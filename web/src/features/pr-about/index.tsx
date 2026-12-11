import { PublicLayout } from '@/components/layout'
import { Footer } from '@/components/layout/components/footer'

import { AboutHero } from './components/about-hero'
import {
  AboutCTA,
  AboutFAQ,
  AboutOffices,
  AboutProcess,
} from './components/about-process'
import {
  AboutCompany,
  AboutMission,
  AboutPillars,
} from './components/about-sections'

/** Credex "About Us" page, mirroring https://credex.rocks/about-us. */
export function CredexAbout() {
  return (
    <PublicLayout showMainContainer={false}>
      <AboutHero />
      <AboutMission />
      <AboutCompany />
      <AboutPillars />
      <AboutProcess />
      <AboutCTA />
      <AboutFAQ />
      <AboutOffices />
      <Footer />
    </PublicLayout>
  )
}
