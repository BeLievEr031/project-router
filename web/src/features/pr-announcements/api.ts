import { api } from '@/lib/api'
import {
  createServerError,
  requireServerSuccess,
} from '@/lib/server-error-message'

import type { Announcement, ApiResponse } from './types'

export const ANNOUNCEMENTS_QUERY_KEY = ['pr', 'announcements'] as const

export async function listAnnouncements(): Promise<Announcement[]> {
  const res = await api.get<ApiResponse<Announcement[]>>(
    '/api/pr/announcements'
  )
  return requireServerSuccess(res.data).data ?? []
}

export async function createAnnouncement(input: {
  title: string
  body: string
}): Promise<Announcement | undefined> {
  const res = await api.post<ApiResponse<Announcement>>(
    '/api/pr/announcements',
    input
  )
  if (!res.data.success) throw createServerError(res.data)
  return res.data.data
}

export async function deleteAnnouncement(id: number): Promise<void> {
  const res = await api.delete<ApiResponse<never>>(
    `/api/pr/announcements/${id}`
  )
  if (!res.data.success) throw createServerError(res.data)
}
