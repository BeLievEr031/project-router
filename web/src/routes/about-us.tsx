import { createFileRoute } from '@tanstack/react-router'

import { CredexAbout } from '@/features/pr-about'

export const Route = createFileRoute('/about-us')({
  component: CredexAbout,
})
