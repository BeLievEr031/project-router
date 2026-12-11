import { createFileRoute, redirect } from '@tanstack/react-router'

import { UserUsageDetail } from '@/features/pr-user-usage/user-usage-detail'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_authenticated/pr/user-usage/$userId')({
  beforeLoad: ({ params }) => {
    const { auth } = useAuthStore.getState()
    if ((auth.user?.role ?? 0) < ROLE.ADMIN) {
      throw redirect({ to: '/403' })
    }
    if (!/^\d+$/.test(params.userId)) {
      throw redirect({
        to: '/dashboard/$section',
        params: { section: 'user-usage' },
      })
    }
  },
  component: UserUsageDetailRoute,
})

function UserUsageDetailRoute() {
  const params = Route.useParams()
  return <UserUsageDetail userId={Number(params.userId)} />
}
