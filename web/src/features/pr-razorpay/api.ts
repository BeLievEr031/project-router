import type { AmountRequest, AmountResponse } from '@/features/wallet/types'
import { api } from '@/lib/api'

export type RazorpayOrder = {
  key_id: string
  order_id: string
  amount: number
  currency: string
  name: string
  email?: string
  username?: string
}

export type RazorpayPaymentResult = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

type GatewayResponse<T> = {
  message: string
  data?: T | string
}

export async function calculateRazorpayAmount(
  request: AmountRequest
): Promise<AmountResponse> {
  const res = await api.post('/api/pr/razorpay/amount', request, {
    skipBusinessError: true,
  } as Record<string, unknown>)
  return res.data
}

export async function createRazorpayOrder(
  amount: number
): Promise<GatewayResponse<RazorpayOrder>> {
  const res = await api.post('/api/pr/razorpay/order', { amount }, {
    skipBusinessError: true,
  } as Record<string, unknown>)
  return res.data
}

export async function verifyRazorpayPayment(
  result: RazorpayPaymentResult
): Promise<GatewayResponse<{ status: 'success' | 'pending' }>> {
  const res = await api.post('/api/pr/razorpay/verify', result, {
    skipBusinessError: true,
  } as Record<string, unknown>)
  return res.data
}
