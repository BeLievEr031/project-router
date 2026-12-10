import { createFileRoute } from '@tanstack/react-router'

import { Announcements } from '@/features/pr-announcements'

export const Route = createFileRoute('/_authenticated/pr/announcements')({
  component: Announcements,
})
