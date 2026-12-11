// project-router (Credex) addition: Razorpay top-up settlement.
//
// This file lives in package model only so it can reuse the same locked,
// atomic crediting path as the upstream gateways (lockForUpdate,
// creditTopUpQuota). It does not change any upstream file.

package model

import (
	"errors"
	"fmt"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

const (
	PaymentMethodRazorpay   = "razorpay"
	PaymentProviderRazorpay = "razorpay"
)

// ErrTopUpPaidAmountMismatch means the gateway reported a different paid
// amount or currency than the order was created with.
var ErrTopUpPaidAmountMismatch = errors.New("paid amount does not match the top-up order")

// RazorpayOrderPaise is the amount in paise a Razorpay top-up order must be paid with.
func RazorpayOrderPaise(topUp *TopUp) int64 {
	return decimal.NewFromFloat(topUp.Money).Mul(decimal.NewFromInt(100)).Round(0).IntPart()
}

// RechargeRazorpay credits a pending Razorpay top-up exactly once.
//
// The order row is locked and its status, provider and paid amount are checked
// inside one transaction together with the quota credit, so concurrent or
// repeated confirmations (checkout callback and webhook) credit at most once.
// alreadyDone is true when the order had already been completed.
func RechargeRazorpay(tradeNo string, paidPaise int64, currency string, callerIp string) (alreadyDone bool, err error) {
	if tradeNo == "" {
		return false, errors.New("payment order number not provided")
	}

	var quotaToAdd int
	topUp := &TopUp{}

	refCol := "`trade_no`"
	if common.UsingMainDatabase(common.DatabaseTypePostgreSQL) {
		refCol = `"trade_no"`
	}

	err = DB.Transaction(func(tx *gorm.DB) error {
		if err := lockForUpdate(tx).Where(refCol+" = ?", tradeNo).First(topUp).Error; err != nil {
			return ErrTopUpNotFound
		}
		if topUp.PaymentProvider != PaymentProviderRazorpay {
			return ErrPaymentMethodMismatch
		}
		if topUp.Status == common.TopUpStatusSuccess {
			alreadyDone = true
			return nil
		}
		if topUp.Status != common.TopUpStatusPending {
			return ErrTopUpStatusInvalid
		}
		if currency != "INR" || paidPaise != RazorpayOrderPaise(topUp) {
			return ErrTopUpPaidAmountMismatch
		}

		var quotaErr error
		quotaToAdd, quotaErr = common.WalletQuotaFromDecimalStrict(
			decimal.NewFromInt(topUp.Amount).Mul(decimal.NewFromFloat(common.QuotaPerUnit)),
		)
		if quotaErr != nil || quotaToAdd <= 0 {
			return ErrInvalidTopUpQuota
		}

		topUp.CompleteTime = common.GetTimestamp()
		topUp.Status = common.TopUpStatusSuccess
		if err := tx.Save(topUp).Error; err != nil {
			return err
		}
		return creditTopUpQuota(tx, topUp.UserId, quotaToAdd, nil)
	})
	if err != nil {
		common.SysError(common.LogText("razorpay topup failed trade_no=%s: %s", tradeNo, err.Error()))
		return false, err
	}
	if alreadyDone {
		return true, nil
	}

	syncCreditUserQuotaCache(topUp.UserId, quotaToAdd, common.LogText("razorpay topup"))
	RecordTopupLog(topUp.UserId, common.NewMessage(
		"{{provider}} top-up succeeded, amount added: {{quota}}, payment amount: {{amount}}",
		map[string]any{
			"provider": "Razorpay",
			"quota":    logger.FormatQuota(quotaToAdd),
			"amount":   fmt.Sprintf("₹%.2f", topUp.Money),
		},
	), callerIp, topUp.PaymentMethod, PaymentMethodRazorpay)
	return false, nil
}
