package projectrouter

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/shopspring/decimal"
)

// Razorpay configuration comes from environment variables so the API secret
// and webhook secret never live in the database or the admin UI.
//
//	RAZORPAY_KEY_ID          rzp_test_... or rzp_live_...
//	RAZORPAY_KEY_SECRET      API key secret
//	RAZORPAY_WEBHOOK_SECRET  secret set on the webhook in the Razorpay dashboard
//	RAZORPAY_UNIT_PRICE      INR charged per 1 unit of credit (e.g. per $1 of quota)
//	RAZORPAY_MIN_TOPUP       minimum units per top-up (default 1)
//	RAZORPAY_API_BASE        API base URL (default https://api.razorpay.com)
type razorpayConfig struct {
	KeyID         string
	KeySecret     string
	WebhookSecret string
	UnitPrice     decimal.Decimal
	MinTopUp      int64
	APIBase       string
}

var razorpay razorpayConfig

func loadRazorpayConfig() razorpayConfig {
	cfg := razorpayConfig{
		KeyID:         strings.TrimSpace(os.Getenv("RAZORPAY_KEY_ID")),
		KeySecret:     strings.TrimSpace(os.Getenv("RAZORPAY_KEY_SECRET")),
		WebhookSecret: strings.TrimSpace(os.Getenv("RAZORPAY_WEBHOOK_SECRET")),
		MinTopUp:      1,
		APIBase:       strings.TrimRight(strings.TrimSpace(os.Getenv("RAZORPAY_API_BASE")), "/"),
	}
	if cfg.APIBase == "" {
		cfg.APIBase = "https://api.razorpay.com"
	}
	if price, err := decimal.NewFromString(strings.TrimSpace(os.Getenv("RAZORPAY_UNIT_PRICE"))); err == nil && price.IsPositive() {
		cfg.UnitPrice = price
	}
	if minTopUp, err := strconv.ParseInt(strings.TrimSpace(os.Getenv("RAZORPAY_MIN_TOPUP")), 10, 64); err == nil && minTopUp > 0 {
		cfg.MinTopUp = minTopUp
	}
	return cfg
}

func (cfg razorpayConfig) configured() bool {
	return cfg.KeyID != "" && cfg.KeySecret != "" && cfg.WebhookSecret != "" && cfg.UnitPrice.IsPositive()
}

// enabled mirrors the upstream gateways: payments stay off until the admin has
// confirmed the payment compliance notice in System Settings.
func (cfg razorpayConfig) enabled() bool {
	return cfg.configured() && operation_setting.IsPaymentComplianceConfirmed()
}

// minTopUpAmount is the minimum in the unit the wallet sends (tokens when the
// quota display type is tokens, otherwise currency units).
func (cfg razorpayConfig) minTopUpAmount() int64 {
	if operation_setting.GetQuotaDisplayType() == operation_setting.QuotaDisplayTypeTokens {
		return cfg.MinTopUp * int64(common.QuotaPerUnit)
	}
	return cfg.MinTopUp
}

// AppendTopUpPayMethods adds Razorpay to the wallet's payment method list when
// it is enabled. Called from upstream controller.GetTopUpInfo.
func AppendTopUpPayMethods(methods []map[string]string) []map[string]string {
	if !razorpay.enabled() {
		return methods
	}
	for _, method := range methods {
		if method["type"] == paymentTypeRazorpay {
			return methods
		}
	}
	return append(slices.Clone(methods), map[string]string{
		"name":      "Razorpay",
		"type":      paymentTypeRazorpay,
		"color":     "#0C2451",
		"min_topup": strconv.FormatInt(razorpay.minTopUpAmount(), 10),
	})
}

const paymentTypeRazorpay = "razorpay"

// signatureValid compares a hex HMAC-SHA256 of message in constant time.
func signatureValid(message []byte, secret string, signature string) bool {
	if secret == "" || signature == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(message)
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(strings.ToLower(strings.TrimSpace(signature))))
}

type razorpayOrder struct {
	ID         string `json:"id"`
	Amount     int64  `json:"amount"`
	AmountPaid int64  `json:"amount_paid"`
	Currency   string `json:"currency"`
	Status     string `json:"status"`
}

var razorpayHTTPClient = &http.Client{Timeout: 15 * time.Second}

func (cfg razorpayConfig) call(ctx context.Context, method string, path string, body any, out any) error {
	var reader io.Reader
	if body != nil {
		raw, err := common.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, cfg.APIBase+path, reader)
	if err != nil {
		return err
	}
	req.SetBasicAuth(cfg.KeyID, cfg.KeySecret)
	req.Header.Set("Content-Type", "application/json")
	resp, err := razorpayHTTPClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("razorpay %s %s: status %d: %s", method, path, resp.StatusCode, strings.TrimSpace(string(raw)))
	}
	return common.Unmarshal(raw, out)
}

func (cfg razorpayConfig) createOrder(ctx context.Context, paise int64, receipt string, notes map[string]string) (*razorpayOrder, error) {
	order := &razorpayOrder{}
	err := cfg.call(ctx, http.MethodPost, "/v1/orders", map[string]any{
		"amount":   paise,
		"currency": "INR",
		"receipt":  receipt,
		"notes":    notes,
	}, order)
	if err != nil {
		return nil, err
	}
	if order.ID == "" || order.Amount != paise || order.Currency != "INR" {
		return nil, errors.New("razorpay returned an unexpected order")
	}
	return order, nil
}

func (cfg razorpayConfig) fetchOrder(ctx context.Context, orderID string) (*razorpayOrder, error) {
	order := &razorpayOrder{}
	if err := cfg.call(ctx, http.MethodGet, "/v1/orders/"+orderID, nil, order); err != nil {
		return nil, err
	}
	return order, nil
}
