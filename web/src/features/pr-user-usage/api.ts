import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

export type UserUsageRow = {
  user_id: number
  username: string
  display_name: string
  email: string
  group: string
  role: number
  status: number
  balance: number
  used_quota: number
  request_count: number
  token_used: number
  model_count: number
  last_used_at: number
  created_at: number
}

export type UsersSummary = {
  users: number
  used_quota: number
  request_count: number
  balance: number
}

export type UsersUsagePage = {
  items: UserUsageRow[]
  total: number
  page: number
  page_size: number
  summary: UsersSummary
}

export type UsageGranularity = 'day' | 'month'

export type UsageBucket = {
  period: string
  start_timestamp: number
  request_count: number
  quota: number
  token_used: number
}

export type UsageModelRow = {
  model_name: string
  request_count: number
  quota: number
  token_used: number
}

export type UserUsageSeries = {
  user: {
    user_id: number
    username: string
    display_name: string
    email: string
    group: string
    status: number
    balance: number
    used_quota: number
    request_count: number
    created_at: number
  }
  granularity: UsageGranularity
  buckets: UsageBucket[]
  models: UsageModelRow[]
  totals: { request_count: number; quota: number; token_used: number }
}

type ApiResult<T> = { success: boolean; message?: string; data: T }

export async function getUsersUsage(params: {
  keyword?: string
  p: number
  page_size: number
}): Promise<UsersUsagePage> {
  const res = await api.get<ApiResult<UsersUsagePage>>('/api/pr/usage/users', {
    params,
  })
  return requireServerSuccess(res.data).data
}

export async function getUserUsageSeries(
  userId: number,
  params: {
    start_timestamp: number
    end_timestamp: number
    granularity: UsageGranularity
  }
): Promise<UserUsageSeries> {
  const res = await api.get<ApiResult<UserUsageSeries>>(
    `/api/pr/usage/users/${userId}/series`,
    { params: { ...params, tz_offset: new Date().getTimezoneOffset() } }
  )
  return requireServerSuccess(res.data).data
}
