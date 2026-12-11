package projectrouter

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
)

// Expected signatures are HMAC-SHA256 hex digests computed independently of
// this package, in the formats Razorpay uses for checkout and webhooks.
func TestSignatureValid(t *testing.T) {
	const checkoutSig = "3d226dc94b0c5b25d0fce34953ceea850df2e790cc472a1797d462dc0133af7d"
	const webhookSig = "1bd3788d3c7f6e6a85fcb09f9c84a3e7cc87040ce1751fd9331dff21a5d4d275"

	tests := []struct {
		name      string
		message   string
		secret    string
		signature string
		want      bool
	}{
		{"checkout order|payment", "order_N1a2b3c4d5|pay_P9z8y7x6w5", "test_key_secret", checkoutSig, true},
		{"webhook body", `{"event":"order.paid"}`, "whsec_test", webhookSig, true},
		{"uppercase hex accepted", "order_N1a2b3c4d5|pay_P9z8y7x6w5", "test_key_secret", strings.ToUpper(checkoutSig), true},
		{"other payment id rejected", "order_N1a2b3c4d5|pay_OTHER", "test_key_secret", checkoutSig, false},
		{"wrong secret rejected", "order_N1a2b3c4d5|pay_P9z8y7x6w5", "other_secret", checkoutSig, false},
		{"tampered body rejected", `{"event":"order.paid" }`, "whsec_test", webhookSig, false},
		{"empty signature rejected", "order_N1a2b3c4d5|pay_P9z8y7x6w5", "test_key_secret", "", false},
		{"empty secret rejected", "order_N1a2b3c4d5|pay_P9z8y7x6w5", "", checkoutSig, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, signatureValid([]byte(tt.message), tt.secret, tt.signature))
		})
	}
}
