package projectrouter

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
)

const razorpayWebhookBodyLimit = 1 << 20

func registerRazorpayRoutes(g *gin.RouterGroup) {
	user := g.Group("/razorpay", middleware.DisableCache(), middleware.UserAuth())
	user.POST("/amount", razorpayAmount)
	user.POST("/order", middleware.CriticalRateLimit(), razorpayCreateOrder)
	user.POST("/verify", middleware.CriticalRateLimit(), razorpayVerify)
	g.POST("/razorpay/webhook", razorpayWebhook)
}

// razorpayError answers in the same {"message": "error", "data": text} shape
// the wallet page expects from upstream payment endpoints.
func razorpayError(c *gin.Context, text string) {
	c.JSON(http.StatusOK, gin.H{"message": "error", "data": text})
}

type razorpayTopUp struct {
	units int64           // credit units stored on the order (amount / QuotaPerUnit in token mode)
	money decimal.Decimal // INR, rounded to paise
}

// quoteRazorpayTopUp validates a wallet amount and prices it in INR with the
// same group ratio and amount discounts the upstream gateways apply.
func quoteRazorpayTopUp(c *gin.Context, amount int64) (*razorpayTopUp, bool) {
	if !razorpay.enabled() {
		razorpayError(c, "Razorpay payment is not enabled")
		return nil, false
	}
	minTopUp := razorpay.minTopUpAmount()
	if amount < minTopUp {
		razorpayError(c, fmt.Sprintf("Top-up amount cannot be less than %d", minTopUp))
		return nil, false
	}

	units := amount
	if operation_setting.GetQuotaDisplayType() == operation_setting.QuotaDisplayTypeTokens {
		units = decimal.NewFromInt(amount).Div(decimal.NewFromFloat(common.QuotaPerUnit)).IntPart()
	}
	quota, err := common.WalletQuotaFromDecimalStrict(decimal.NewFromInt(units).Mul(decimal.NewFromFloat(common.QuotaPerUnit)))
	if err != nil || units <= 0 || quota <= 0 {
		razorpayError(c, "Invalid top-up amount")
		return nil, false
	}
	userID := c.GetInt("id")
	if err := model.ValidateTopUpQuotaCapacity(userID, quota); err != nil {
		razorpayError(c, err.Error())
		return nil, false
	}

	group, err := model.GetUserGroup(userID, true)
	if err != nil {
		razorpayError(c, "Failed to get the user group")
		return nil, false
	}
	ratio := common.GetTopupGroupRatio(group)
	if ratio <= 0 {
		ratio = 1
	}
	discount := 1.0
	if ds, ok := operation_setting.GetPaymentSetting().AmountDiscount[int(amount)]; ok && ds > 0 {
		discount = ds
	}
	money := decimal.NewFromInt(units).
		Mul(razorpay.UnitPrice).
		Mul(decimal.NewFromFloat(ratio)).
		Mul(decimal.NewFromFloat(discount)).
		Round(2)
	// Razorpay's minimum order is ₹1.00.
	if money.LessThan(decimal.NewFromInt(1)) {
		razorpayError(c, "Payment amount is too low")
		return nil, false
	}
	return &razorpayTopUp{units: units, money: money}, true
}

type razorpayAmountRequest struct {
	Amount int64 `json:"amount"`
}

func razorpayAmount(c *gin.Context) {
	var req razorpayAmountRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		razorpayError(c, "Invalid parameters")
		return
	}
	quote, ok := quoteRazorpayTopUp(c, req.Amount)
	if !ok {
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "success", "data": quote.money.StringFixed(2)})
}

func razorpayCreateOrder(c *gin.Context) {
	var req razorpayAmountRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		razorpayError(c, "Invalid parameters")
		return
	}
	quote, ok := quoteRazorpayTopUp(c, req.Amount)
	if !ok {
		return
	}
	userID := c.GetInt("id")
	user, err := model.GetUserById(userID, false)
	if err != nil || user == nil {
		razorpayError(c, "User does not exist")
		return
	}

	ctx := c.Request.Context()
	paise := quote.money.Mul(decimal.NewFromInt(100)).IntPart()
	receipt := fmt.Sprintf("pr-%d-%d", userID, time.Now().UnixMilli())
	order, err := razorpay.createOrder(ctx, paise, receipt, map[string]string{
		"user_id": strconv.Itoa(userID),
		"units":   strconv.FormatInt(quote.units, 10),
	})
	if err != nil {
		logger.LogError(ctx, common.LogText("Razorpay failed to create order user_id=%d amount=%d error=%q", userID, req.Amount, err.Error()))
		razorpayError(c, "Failed to start payment")
		return
	}

	money, _ := quote.money.Float64()
	topUp := &model.TopUp{
		UserId:          userID,
		Amount:          quote.units,
		Money:           money,
		TradeNo:         order.ID,
		PaymentMethod:   model.PaymentMethodRazorpay,
		PaymentProvider: model.PaymentProviderRazorpay,
		CreateTime:      time.Now().Unix(),
		Status:          common.TopUpStatusPending,
	}
	if err := topUp.Insert(); err != nil {
		logger.LogError(ctx, common.LogText("Razorpay failed to save top-up order user_id=%d order_id=%s error=%q", userID, order.ID, err.Error()))
		razorpayError(c, "Failed to create order")
		return
	}
	logger.LogInfo(ctx, common.LogText("Razorpay top-up order created user_id=%d order_id=%s units=%d money=%s", userID, order.ID, quote.units, quote.money.StringFixed(2)))

	c.JSON(http.StatusOK, gin.H{
		"message": "success",
		"data": gin.H{
			"key_id":   razorpay.KeyID,
			"order_id": order.ID,
			"amount":   order.Amount,
			"currency": order.Currency,
			"name":     common.SystemName,
			"email":    user.Email,
			"username": user.Username,
		},
	})
}

type razorpayVerifyRequest struct {
	OrderID   string `json:"razorpay_order_id"`
	PaymentID string `json:"razorpay_payment_id"`
	Signature string `json:"razorpay_signature"`
}

// razorpayVerify runs after the checkout popup reports success. The signature
// proves the payment belongs to the order; the order is then re-fetched from
// Razorpay and credited only once Razorpay reports it paid in full. If the
// payment is not captured yet, the webhook finishes the order later.
func razorpayVerify(c *gin.Context) {
	var req razorpayVerifyRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.OrderID == "" || req.PaymentID == "" {
		razorpayError(c, "Invalid parameters")
		return
	}
	if !razorpay.configured() {
		razorpayError(c, "Razorpay payment is not enabled")
		return
	}
	ctx := c.Request.Context()
	if !signatureValid([]byte(req.OrderID+"|"+req.PaymentID), razorpay.KeySecret, req.Signature) {
		logger.LogWarn(ctx, common.LogText("Razorpay payment signature invalid order_id=%s client_ip=%s", req.OrderID, c.ClientIP()))
		razorpayError(c, "Payment verification failed")
		return
	}
	topUp := model.GetTopUpByTradeNo(req.OrderID)
	if topUp == nil || topUp.UserId != c.GetInt("id") || topUp.PaymentProvider != model.PaymentProviderRazorpay {
		razorpayError(c, "Order not found")
		return
	}
	if topUp.Status == common.TopUpStatusSuccess {
		c.JSON(http.StatusOK, gin.H{"message": "success", "data": gin.H{"status": "success"}})
		return
	}

	order, err := razorpay.fetchOrder(ctx, req.OrderID)
	if err != nil {
		logger.LogError(ctx, common.LogText("Razorpay failed to fetch order order_id=%s error=%q", req.OrderID, err.Error()))
		c.JSON(http.StatusOK, gin.H{"message": "success", "data": gin.H{"status": "pending"}})
		return
	}
	if order.Status != "paid" {
		c.JSON(http.StatusOK, gin.H{"message": "success", "data": gin.H{"status": "pending"}})
		return
	}
	if _, err := model.RechargeRazorpay(order.ID, order.AmountPaid, order.Currency, c.ClientIP()); err != nil {
		razorpayError(c, "Payment received but crediting failed, please contact support")
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "success", "data": gin.H{"status": "success"}})
}

type razorpayWebhookEvent struct {
	Event   string `json:"event"`
	Payload struct {
		Payment struct {
			Entity struct {
				ID       string `json:"id"`
				OrderID  string `json:"order_id"`
				Amount   int64  `json:"amount"`
				Currency string `json:"currency"`
				Status   string `json:"status"`
			} `json:"entity"`
		} `json:"payment"`
		Order struct {
			Entity razorpayOrder `json:"entity"`
		} `json:"order"`
	} `json:"payload"`
}

// razorpayWebhook handles order.paid and payment.captured. Configure it in the
// Razorpay dashboard at https://<your domain>/api/pr/razorpay/webhook.
func razorpayWebhook(c *gin.Context) {
	ctx := c.Request.Context()
	if !razorpay.configured() {
		c.AbortWithStatus(http.StatusForbidden)
		return
	}
	body, err := io.ReadAll(io.LimitReader(c.Request.Body, razorpayWebhookBodyLimit+1))
	if err != nil || len(body) > razorpayWebhookBodyLimit {
		c.AbortWithStatus(http.StatusBadRequest)
		return
	}
	if !signatureValid(body, razorpay.WebhookSecret, c.GetHeader("X-Razorpay-Signature")) {
		logger.LogWarn(ctx, common.LogText("Razorpay webhook signature invalid client_ip=%s", c.ClientIP()))
		c.AbortWithStatus(http.StatusBadRequest)
		return
	}
	var event razorpayWebhookEvent
	if err := common.Unmarshal(body, &event); err != nil {
		c.AbortWithStatus(http.StatusBadRequest)
		return
	}

	var orderID, currency string
	var paidPaise int64
	switch event.Event {
	case "order.paid":
		order := event.Payload.Order.Entity
		orderID, paidPaise, currency = order.ID, order.AmountPaid, order.Currency
	case "payment.captured":
		payment := event.Payload.Payment.Entity
		orderID, paidPaise, currency = payment.OrderID, payment.Amount, payment.Currency
	default:
		c.Status(http.StatusOK)
		return
	}
	if !strings.HasPrefix(orderID, "order_") {
		c.Status(http.StatusOK)
		return
	}

	alreadyDone, err := model.RechargeRazorpay(orderID, paidPaise, strings.ToUpper(currency), c.ClientIP())
	switch {
	case err == nil:
		if !alreadyDone {
			logger.LogInfo(ctx, common.LogText("Razorpay top-up succeeded order_id=%s paid_paise=%d event=%s", orderID, paidPaise, event.Event))
		}
		c.Status(http.StatusOK)
	case errors.Is(err, model.ErrTopUpNotFound), errors.Is(err, model.ErrPaymentMethodMismatch):
		// Not a Credex top-up order (e.g. a payment made elsewhere on the same account).
		c.Status(http.StatusOK)
	case errors.Is(err, model.ErrTopUpPaidAmountMismatch), errors.Is(err, model.ErrTopUpStatusInvalid),
		errors.Is(err, model.ErrInvalidTopUpQuota), errors.Is(err, model.ErrTopUpQuotaLimitExceeded):
		// Retrying cannot fix these; an admin can complete the order manually.
		logger.LogError(ctx, common.LogText("Razorpay webhook rejected order_id=%s paid_paise=%d currency=%s error=%q", orderID, paidPaise, currency, err.Error()))
		c.Status(http.StatusOK)
	default:
		// Temporary failure: a non-2xx makes Razorpay retry the webhook.
		logger.LogError(ctx, common.LogText("Razorpay webhook crediting failed order_id=%s error=%q", orderID, err.Error()))
		c.AbortWithStatus(http.StatusInternalServerError)
	}
}
