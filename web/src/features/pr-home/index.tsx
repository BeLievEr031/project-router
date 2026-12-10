import { PublicLayout } from '@/components/layout'
import { Footer } from '@/components/layout/components/footer'
import { Home as UpstreamHome } from '@/features/home'
import { useHomePageContent } from '@/features/home/hooks'
import { useAuthStore } from '@/stores/auth-store'

import { CredexHero } from './components/hero'
import { CredexCTA, CredexProviders, CredexSteps } from './components/sections'

/**
 * Credex home page. When an admin sets custom home page content in System
 * Settings, upstream's home page renders it instead, so that setting keeps working.
 */
export function CredexHome() {
  const isAuthenticated = useAuthStore((state) => !!state.auth.user)
  const homePage = useHomePageContent()

  if (!homePage.isLoaded || homePage.content) {
    return <UpstreamHome />
  }

  return (
    <PublicLayout showMainContainer={false}>
      <CredexHero isAuthenticated={isAuthenticated} />
      <CredexSteps />
      <CredexProviders />
      <CredexCTA isAuthenticated={isAuthenticated} />
      <Footer />
    </PublicLayout>
  )
}
