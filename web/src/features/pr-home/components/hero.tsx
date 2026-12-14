import { Link } from '@tanstack/react-router'
import { ArrowRight, CircleCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

type CredexHeroProps = {
  isAuthenticated: boolean
}

const TRUST_POINTS = [
  'OpenAI-compatible API',
  'Pay as you go',
  'Usage logs & spend limits',
  '24×7 support',
] as const

export function CredexHero(props: CredexHeroProps) {
  const { t } = useTranslation()

  return (
    <section className='pr-grid-bg relative overflow-hidden'>
      <div className='mx-auto flex max-w-5xl flex-col items-center px-4 pt-32 pb-16 text-center sm:pt-40'>
        <div className='bg-background/80 flex max-w-full items-center gap-2 rounded-full border p-1 pr-4 text-xs backdrop-blur sm:text-sm'>
          <span className='bg-accent text-accent-foreground shrink-0 rounded-full px-3 py-1 font-medium whitespace-nowrap'>
            {t('ONE KEY')}
          </span>
          <span>{t('Every major model, one OpenAI-compatible API')}</span>
        </div>

        <h1 className='mt-8 text-4xl leading-tight font-semibold sm:text-6xl'>
          <span className='pr-brand-gradient-text'>{t('Save Up To 50%')}</span>
          <br />
          {t('On AI Model APIs')}
        </h1>

        <p className='text-muted-foreground mt-6 max-w-2xl text-lg'>
          {t(
            'Call OpenAI, Claude, Gemini, DeepSeek, Kimi and more through one endpoint, billed from verified discounted credits. No infrastructure changes.'
          )}
        </p>

        <div className='mt-10 flex flex-wrap justify-center gap-3'>
          {props.isAuthenticated ? (
            <Button
              size='lg'
              className='bg-foreground text-background hover:bg-foreground/90'
              render={<Link to='/dashboard' />}
            >
              {t('Go to Dashboard')}
              <ArrowRight className='ml-1 size-4' />
            </Button>
          ) : (
            <>
              <Button
                size='lg'
                className='bg-foreground text-background hover:bg-foreground/90'
                render={<Link to='/sign-up' />}
              >
                {t('Get your API key')}
                <ArrowRight className='ml-1 size-4' />
              </Button>
              <Button
                size='lg'
                variant='outline'
                render={<Link to='/pricing' />}
              >
                {t('View model pricing')}
              </Button>
            </>
          )}
        </div>

        <ul className='text-muted-foreground mt-14 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm'>
          {TRUST_POINTS.map((point) => (
            <li key={point} className='flex items-center gap-2'>
              <CircleCheck className='text-primary size-4' aria-hidden />
              {t(point)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
