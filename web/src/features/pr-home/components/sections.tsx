import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

const STEPS = [
  {
    title: 'Create your account',
    description: 'Sign up and get access to the console in a minute.',
  },
  {
    title: 'Top up your wallet',
    description: 'Add balance and pay only for the tokens you use.',
  },
  {
    title: 'Swap your base URL',
    description: 'Point your existing SDK at Credex and keep your code.',
  },
] as const

const PROVIDERS = [
  'OpenAI',
  'Anthropic Claude',
  'Google Gemini',
  'AWS Bedrock',
  'Azure OpenAI',
  'DeepSeek',
  'Kimi (Moonshot AI)',
] as const

export function CredexSteps() {
  const { t } = useTranslation()
  const baseUrl = `${window.location.origin}/v1`

  return (
    <section className='mx-auto max-w-6xl px-4 py-20'>
      <p className='text-primary text-sm font-medium tracking-wide uppercase'>
        {t('How it works')}
      </p>
      <h2 className='mt-2 max-w-2xl text-3xl font-semibold sm:text-4xl'>
        {t('Three steps to cheaper AI calls')}
      </h2>

      <div className='mt-10 grid gap-6 lg:grid-cols-2'>
        <ol className='grid gap-4'>
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className='bg-card flex gap-4 rounded-xl border p-5'
            >
              <span className='text-primary font-mono text-sm font-semibold'>
                {String(index + 1).padStart(2, '0')}
              </span>
              <div>
                <h3 className='font-semibold'>{t(step.title)}</h3>
                <p className='text-muted-foreground mt-1 text-sm'>
                  {t(step.description)}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className='overflow-hidden rounded-xl border bg-[oklch(0.218_0_0)] text-sm text-white'>
          <div className='border-b border-white/10 px-4 py-2 text-xs text-white/60'>
            {t('Works with the OpenAI SDK')}
          </div>
          <pre className='overflow-x-auto p-4 leading-relaxed'>
            <code>
              <span className='text-white/50'>from</span> openai{' '}
              <span className='text-white/50'>import</span> OpenAI{'\n\n'}
              client = OpenAI({'\n'}
              {'    '}base_url=
              <span className='text-[oklch(0.849_0.202_156.6)]'>
                "{baseUrl}"
              </span>
              ,{'\n'}
              {'    '}api_key=
              <span className='text-[oklch(0.849_0.202_156.6)]'>"sk-..."</span>,
              {'\n'})
            </code>
          </pre>
        </div>
      </div>
    </section>
  )
}

export function CredexProviders() {
  const { t } = useTranslation()

  return (
    <section className='bg-muted/60 border-y'>
      <div className='mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center'>
        <h2 className='text-2xl font-semibold sm:text-3xl'>
          {t('Same platforms you already use')}
        </h2>
        <p className='text-muted-foreground mt-2'>
          {t(
            'No infrastructure changes. Check live model availability and prices.'
          )}
        </p>
        <ul className='mt-8 flex flex-wrap justify-center gap-3'>
          {PROVIDERS.map((name) => (
            <li
              key={name}
              className='bg-background rounded-full border px-4 py-2 text-sm font-medium'
            >
              {name}
            </li>
          ))}
        </ul>
        <Button variant='link' className='mt-4' render={<Link to='/pricing' />}>
          {t('See all models and prices')}
          <ArrowRight className='ml-1 size-4' />
        </Button>
      </div>
    </section>
  )
}

type CredexCTAProps = {
  isAuthenticated: boolean
}

export function CredexCTA(props: CredexCTAProps) {
  const { t } = useTranslation()

  return (
    <section className='mx-auto max-w-6xl px-4 py-20'>
      <div className='flex flex-col items-center rounded-2xl bg-[oklch(0.314_0.038_220.4)] px-6 py-14 text-center text-white'>
        <h2 className='text-3xl font-semibold sm:text-4xl'>
          {t('Start saving on every API call')}
        </h2>
        <p className='mt-3 max-w-xl text-white/70'>
          {t('Create an account, top up, and switch one line of code.')}
        </p>
        <Button
          size='lg'
          className='mt-8 bg-[oklch(0.849_0.202_156.6)] text-[oklch(0.2_0.05_160)] hover:bg-[oklch(0.849_0.202_156.6)]/90'
          render={
            <Link to={props.isAuthenticated ? '/dashboard' : '/sign-up'} />
          }
        >
          {props.isAuthenticated ? t('Go to Dashboard') : t('Get your API key')}
          <ArrowRight className='ml-1 size-4' />
        </Button>
      </div>
    </section>
  )
}
