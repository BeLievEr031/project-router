export type Announcement = {
  id: number
  title: string
  body: string
  created_at: number
}

export type ApiResponse<T> = {
  success: boolean
  message?: string
  data?: T
}
