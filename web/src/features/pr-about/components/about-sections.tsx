import { useTranslation } from 'react-i18next'

import { IconBadge } from '@/components/ui/icon-badge'

import { COMPANY_CARDS, PILLARS, type AboutCard } from '../constants'

function Eyebrow(props: { children: string }) {
  return (
    <p className='text-primary text-xs font-semibold tracking-wider uppercase'>
      {props.children}
    </p>
  )
}

function CardGrid(props: { cards: AboutCard[]; columns: string }) {
  const { t } = useTranslation()

  return (
    <div className={`mt-10 grid gap-4 ${props.columns}`}>
      {props.cards.map((card) => (
        <div key={card.title} className='bg-card rounded-xl border p-6'>
          <IconBadge tone='primary' size='lg'>
            <card.icon />
          </IconBadge>
          <h3 className='mt-5 font-semibold'>{t(card.title)}</h3>
          <p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
            {t(card.description)}
          </p>
        </div>
      ))}
    </div>
  )
}

export function AboutMission() {
  const { t } = useTranslation()

  return (
    <section className='border-y'>
      <div className='mx-auto grid max-w-6xl gap-10 px-4 py-20 lg:grid-cols-2'>
        <div className='lg:self-center'>
          <Eyebrow>{t('OUR MISSION')}</Eyebrow>
          <h2 className='mt-3 text-3xl font-semibold sm:text-4xl'>
            {t('Eliminating digital waste in SaaS & AI computing.')}
          </h2>
          <div className='bg-primary mt-6 h-1 w-14 rounded-full' />
        </div>
        <div className='text-muted-foreground space-y-5 leading-relaxed'>
          <p>
            {t(
              'Credex was founded with a straightforward realization: letting computational resources expire is digital waste. As AI infrastructure becomes the single largest expense line for modern tech companies, capital efficiency is no longer optional, it is a competitive necessity.'
            )}
          </p>
          <p>
            {t(
              'Accelerators, incubators, and cloud providers grant billions in credit pools to startups. When startups pivot, shut down, scale down, or simply over-purchase, those high-value credits sit idle. We established Credex to help companies reclaim cash from these depreciating assets, passing the savings to scaling teams that need them most.'
            )}
          </p>
          <p className='text-foreground font-medium'>
            {t(
              'Our marketplace connects buyers and sellers under double-blind NDAs, backed by secure escrow, with zero code changes required. It’s the exact same service, for up to 50% off.'
            )}
          </p>
        </div>
      </div>
    </section>
  )
}

export function AboutCompany() {
  const { t } = useTranslation()

  return (
    <section className='mx-auto max-w-6xl px-4 py-20'>
      <Eyebrow>{t('THE TEAM & COMPANY')}</Eyebrow>
      <h2 className='mt-3 text-3xl font-semibold sm:text-4xl'>
        {t("Who's behind Credex")}
      </h2>
      <p className='text-muted-foreground mt-4 max-w-4xl leading-relaxed'>
        {t(
          'Credex has offices in Delaware, US, Gurugram, India and Dubai, UAE. We started in 2020 after our founder had to shut down his previous startup and was struggling to pay off his vendors and then he managed to sell off his credits at a discount to get out of debt. Today we help 650 startups and 1500 sellers move $100 Million in AI and cloud credits.'
        )}
      </p>
      <CardGrid cards={COMPANY_CARDS} columns='md:grid-cols-3' />
    </section>
  )
}

export function AboutPillars() {
  const { t } = useTranslation()

  return (
    <section className='bg-muted/60 border-y'>
      <div className='mx-auto max-w-6xl px-4 py-20 text-center'>
        <Eyebrow>{t('OUR CORE PILLARS')}</Eyebrow>
        <h2 className='mt-3 text-3xl font-semibold sm:text-4xl'>
          {t('How we build trust in every transaction')}
        </h2>
        <p className='text-muted-foreground mx-auto mt-4 max-w-xl'>
          {t(
            'Providing a seamless, secure, and fully audited environment to buy and sell cloud credits.'
          )}
        </p>
        <div className='text-left'>
          <CardGrid cards={PILLARS} columns='sm:grid-cols-2 lg:grid-cols-4' />
        </div>
      </div>
    </section>
  )
}
