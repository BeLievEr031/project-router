import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

export type UsageRange = {
  start_timestamp: number
  end_timestamp: number
}

export type UserUsageRow = {
  user_id: number
  username: string
  display_name: string
  email: string
  balance: number
  request_count: number
  quota: number
  token_used: number
  model_count: number
  last_used_at: number
}

export type UsageSummary = {
  users: number
  request_count: number
  quota: number
  token_used: number
}

export type UserUsagePage = {
  items: UserUsageRow[]
  total: number
  page: number
  page_size: number
  summary: UsageSummary
}

export type ModelUsageRow = {
  model_name: string
  request_count: number
  quota: number
  token_used: number
}

type ApiResult<T> = { success: boolean; message?: string; data: T }

export async function getUserUsage(
  params: UsageRange & { keyword?: string; p: number; page_size: number }
): Promise<UserUsagePage> {
  const res = await api.get<ApiResult<UserUsagePage>>('/api/pr/usage/users', {
    params,
  })
  return requireServerSuccess(res.data).data
}

export async function getUserModelUsage(
  userId: number,
  range: UsageRange
): Promise<ModelUsageRow[]> {
  const res = await api.get<ApiResult<ModelUsageRow[]>>(
    `/api/pr/usage/users/${userId}/models`,
    { params: range }
  )
  return requireServerSuccess(res.data).data
}
