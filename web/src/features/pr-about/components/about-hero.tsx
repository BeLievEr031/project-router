import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'

import { CREDEX_LINKS } from '../constants'

export function AboutHero() {
  const { t } = useTranslation()

  return (
    <section className='pr-grid-bg'>
      <div className='mx-auto flex max-w-4xl flex-col items-center px-4 pt-28 pb-16 text-center sm:pt-36'>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to='/' />}>
                {t('Home')}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{t('About Us')}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className='bg-background/80 mt-6 flex max-w-full items-center gap-2 rounded-full border p-1 pr-4 text-xs backdrop-blur sm:text-sm'>
          <span className='bg-accent text-accent-foreground shrink-0 rounded-full px-3 py-1 font-medium whitespace-nowrap'>
            {t('ABOUT CREDEX')}
          </span>
          <span>{t('Optimizing computational runway worldwide')}</span>
        </div>

        <h1 className='mt-8 text-4xl leading-tight font-semibold sm:text-5xl'>
          {t('About Credex:')}
          <br />
          <span className='pr-brand-gradient-text'>
            {t('The Secure Marketplace for AI & Cloud Credits')}
          </span>
        </h1>

        <p className='mt-6 text-xl font-medium'>
          {t('Reshaping Cloud & AI Capital Efficiency')}
        </p>
        <p className='text-muted-foreground mt-4 max-w-2xl'>
          {t(
            'Every year, billions of dollars in cloud and AI credits expire unused, while growing teams pay full price for the same compute. Credex is a secure AI and cloud credit marketplace where startups buy discounted cloud credits and companies sell unused cloud credits before they expire.'
          )}
        </p>

        <div className='mt-10 flex flex-wrap justify-center gap-3'>
          <Button
            size='lg'
            className='bg-foreground text-background hover:bg-foreground/90'
            render={
              <a
                href={CREDEX_LINKS.buy}
                target='_blank'
                rel='noopener noreferrer'
              />
            }
          >
            {t('Get Discounted Credits')}
          </Button>
          <Button
            size='lg'
            variant='outline'
            render={
              <a
                href={CREDEX_LINKS.sell}
                target='_blank'
                rel='noopener noreferrer'
              />
            }
          >
            {t('Sell Unused Credits')}
          </Button>
        </div>
      </div>
    </section>
  )
}
