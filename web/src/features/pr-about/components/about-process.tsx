import { Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'

import { CREDEX_LINKS, FAQS, OFFICES, PROCESS_STEPS } from '../constants'

export function AboutProcess() {
  const { t } = useTranslation()

  return (
    <section className='mx-auto max-w-6xl px-4 py-20'>
      <p className='text-primary text-xs font-semibold tracking-wider uppercase'>
        {t('THE EXCHANGE PROCESS')}
      </p>
      <h2 className='mt-3 text-3xl font-semibold sm:text-4xl'>
        {t('Escrow-Protected Credit Transfers, Fully Vetted')}
      </h2>
      <p className='text-muted-foreground mt-4 max-w-2xl'>
        {t(
          'We remove counterparty risk entirely. Every deal utilizes our escrow workflow, protecting both sides of the transaction.'
        )}
      </p>
      <ol className='mt-10 grid gap-4 md:grid-cols-3'>
        {PROCESS_STEPS.map((step, index) => (
          <li key={step.title} className='bg-card rounded-xl border p-6'>
            <span className='bg-accent text-accent-foreground flex size-9 items-center justify-center rounded-full font-semibold'>
              {index + 1}
            </span>
            <h3 className='mt-5 font-semibold'>{t(step.title)}</h3>
            <p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
              {t(step.description)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function AboutCTA() {
  const { t } = useTranslation()

  return (
    <section className='mx-auto max-w-6xl px-4 pb-20'>
      <div className='flex flex-col items-center rounded-2xl bg-[oklch(0.314_0.038_220.4)] px-6 py-14 text-center text-white'>
        <h2 className='text-3xl font-semibold sm:text-4xl'>
          {t('Ready to reclaim your computational budget?')}
        </h2>
        <p className='mt-3 max-w-xl text-white/70'>
          {t(
            'Whether you want to buy credits at up to 50% off or monetize idle accelerator grants, our team is ready to assist.'
          )}
        </p>
        <div className='mt-8 flex flex-wrap justify-center gap-3'>
          <Button
            size='lg'
            className='bg-[oklch(0.849_0.202_156.6)] text-[oklch(0.2_0.05_160)] hover:bg-[oklch(0.849_0.202_156.6)]/90'
            render={
              <a
                href={CREDEX_LINKS.pricing}
                target='_blank'
                rel='noopener noreferrer'
              />
            }
          >
            {t('Start Saving Now')}
          </Button>
          <Button
            size='lg'
            variant='outline'
            className='border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white'
            render={
              <a
                href={CREDEX_LINKS.contact}
                target='_blank'
                rel='noopener noreferrer'
              />
            }
          >
            {t('Talk to Credit Liquidity Desk')}
          </Button>
        </div>
      </div>
    </section>
  )
}

export function AboutFAQ() {
  const { t } = useTranslation()

  return (
    <section className='mx-auto max-w-3xl px-4 pb-20'>
      <p className='text-primary text-center text-xs font-semibold tracking-wider uppercase'>
        {t('COMMON QUESTIONS')}
      </p>
      <h2 className='mt-3 text-center text-3xl font-semibold sm:text-4xl'>
        {t('Frequently asked questions')}
      </h2>
      <Accordion className='mt-10 w-full'>
        {FAQS.map((faq) => (
          <AccordionItem key={faq.question} value={faq.question}>
            <AccordionTrigger className='text-start text-base hover:no-underline'>
              {t(faq.question)}
            </AccordionTrigger>
            <AccordionContent className='text-muted-foreground leading-relaxed'>
              {t(faq.answer)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

export function AboutOffices() {
  const { t } = useTranslation()

  return (
    <section className='bg-muted/60 border-t'>
      <div className='mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4'>
        {OFFICES.map((office) => (
          <address key={office.country} className='text-sm not-italic'>
            <p className='font-semibold'>{t(office.country)}</p>
            <p className='text-muted-foreground mt-2 leading-relaxed'>
              {office.lines.map((line) => (
                <span key={line} className='block'>
                  {line}
                </span>
              ))}
            </p>
          </address>
        ))}
        <div className='text-sm'>
          <p className='font-semibold'>{t('Contact')}</p>
          <a
            href={CREDEX_LINKS.email}
            className='text-primary mt-2 inline-flex items-center gap-2 hover:underline'
          >
            <Mail className='size-4' aria-hidden />
            team@credex.rocks
          </a>
        </div>
      </div>
    </section>
  )
}
