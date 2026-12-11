import i18next from 'i18next'
import { toast } from 'sonner'

import { handleServerError } from '@/lib/handle-server-error'

import {
  createRazorpayOrder,
  verifyRazorpayPayment,
  type RazorpayOrder,
  type RazorpayPaymentResult,
} from './api'

export { calculateRazorpayAmount } from './api'

export const RAZORPAY_PAYMENT_TYPE = 'razorpay'

const CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js'

type RazorpayCheckout = { open: () => void }
type RazorpayConstructor = new (
  options: Record<string, unknown>
) => RazorpayCheckout

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

export function isRazorpayPayment(paymentType: string): boolean {
  return paymentType === RAZORPAY_PAYMENT_TYPE
}

export function hasRazorpayPayMethod(
  payMethods: { type?: string }[] | null | undefined
): boolean {
  return (
    Array.isArray(payMethods) &&
    payMethods.some((m) => isRazorpayPayment(m.type ?? ''))
  )
}

let checkoutScript: Promise<RazorpayConstructor> | null = null

function loadCheckoutScript(): Promise<RazorpayConstructor> {
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay)
  }
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = CHECKOUT_SCRIPT_URL
      script.async = true
      script.addEventListener(
        'load',
        () =>
          window.Razorpay
            ? resolve(window.Razorpay)
            : reject(new Error('Razorpay Checkout failed to load')),
        { once: true }
      )
      script.addEventListener(
        'error',
        () => {
          checkoutScript = null
          reject(new Error('Razorpay Checkout failed to load'))
        },
        { once: true }
      )
      document.body.appendChild(script)
    })
  }
  return checkoutScript
}

async function confirmPayment(result: RazorpayPaymentResult): Promise<boolean> {
  const response = await verifyRazorpayPayment(result)
  if (response.message !== 'success' || typeof response.data !== 'object') {
    handleServerError(response, i18next.t('Payment verification failed'))
    return false
  }
  if (response.data?.status === 'success') {
    toast.success(
      i18next.t('Payment successful, your balance has been updated')
    )
    return true
  }
  toast.info(
    i18next.t(
      'Payment received and is being confirmed. Your balance will update shortly.'
    )
  )
  return true
}

function openCheckout(
  Razorpay: RazorpayConstructor,
  order: RazorpayOrder
): Promise<boolean> {
  return new Promise((resolve) => {
    const checkout = new Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: i18next.t('Wallet top-up'),
      prefill: { email: order.email ?? '', name: order.username ?? '' },
      theme: { color: '#086841' },
      handler: (result: RazorpayPaymentResult) => {
        confirmPayment(result)
          .then(resolve)
          .catch((error: unknown) => {
            handleServerError(error, i18next.t('Payment verification failed'))
            resolve(false)
          })
      },
      modal: { ondismiss: () => resolve(false) },
    })
    checkout.open()
  })
}

/**
 * Create a Razorpay order for the wallet amount, open Razorpay Checkout and
 * confirm the payment with the server. Resolves true once the payment is
 * completed (credited or awaiting the webhook), false if cancelled or failed.
 */
export async function processRazorpayPayment(
  topupAmount: number
): Promise<boolean> {
  try {
    const [Razorpay, response] = await Promise.all([
      loadCheckoutScript(),
      createRazorpayOrder(Math.floor(topupAmount)),
    ])
    if (
      response.message !== 'success' ||
      typeof response.data !== 'object' ||
      !response.data
    ) {
      handleServerError(response, i18next.t('Payment request failed'))
      return false
    }
    return await openCheckout(Razorpay, response.data)
  } catch (error) {
    handleServerError(error, i18next.t('Payment request failed'))
    return false
  }
}
