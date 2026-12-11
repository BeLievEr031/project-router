import {
  BadgePercent,
  Building2,
  Code,
  Cpu,
  EyeOff,
  Recycle,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

// Content mirrors https://credex.rocks/about-us. Strings are i18n keys
// (English source text) and are rendered through t().

export const CREDEX_SITE = 'https://credex.rocks'

export const CREDEX_LINKS = {
  buy: `${CREDEX_SITE}/`,
  sell: `${CREDEX_SITE}/seller`,
  pricing: `${CREDEX_SITE}/plans-pricing`,
  contact: `${CREDEX_SITE}/contact-us`,
  email: 'mailto:team@credex.rocks',
} as const

export type AboutCard = {
  icon: LucideIcon
  title: string
  description: string
}

export const COMPANY_CARDS: AboutCard[] = [
  {
    icon: Building2,
    title: 'Registered Global Entity',
    description:
      'Operated by Credex, with corporate offices in Dubai Silicon Oasis (UAE), Cyber City, Gurugram (India) and Dover, Delaware (US).',
  },
  {
    icon: BadgePercent,
    title: 'Up to 50% Savings',
    description:
      'Enabling engineering teams to secure genuine AWS, Azure, GCP, OpenAI, Claude, and Gemini compute at substantial discounts compared to direct rates.',
  },
  {
    icon: ShieldCheck,
    title: 'Escrow & Double-Blind NDAs',
    description:
      'Every trade is escrow-protected with double-blind NDAs and thorough balance audits, protecting proprietary agreements and capital on both sides.',
  },
]

export const PILLARS: AboutCard[] = [
  {
    icon: EyeOff,
    title: 'Absolute Discretion',
    description:
      'Identity shielding is critical. We execute double-blind NDAs between parties and Credex, ensuring that private accounts, proprietary deals, and business relationships stay 100% confidential.',
  },
  {
    icon: Cpu,
    title: 'Uncompromised Limits',
    description:
      'No proxy lags or shared pools. You acquire full control of accounts featuring enterprise rate limits and premium tier structures, ensuring your models perform exactly as they would directly.',
  },
  {
    icon: Code,
    title: 'Zero Code Changes',
    description:
      '100% API compatibility. Use your existing software SDKs, configurations, endpoints, and deployment setups. Transition accounts instantly with no developer friction.',
  },
  {
    icon: Recycle,
    title: 'Impact-Led Model',
    description:
      'Reducing computational waste is our sustainability goal. By reusing allocated digital resources, we prevent waste and allow teams to redirect capital back into product growth and R&D.',
  },
]

export const PROCESS_STEPS = [
  {
    title: 'Vendor Audit',
    description:
      'Sellers verify account ownership, credit source, and balance through read-only secure dashboard auditing.',
  },
  {
    title: 'Escrow Funding',
    description:
      'Buyers fund the transaction. The capital remains securely in escrow while credentials or account admin settings are transferred.',
  },
  {
    title: 'Guarantee Transfer',
    description:
      'Credex assists in enabling 2FA, shifting passwords, and confirming active status. Payout is released to the seller only after verification.',
  },
] as const

export const FAQS = [
  {
    question: 'What is Credex?',
    answer:
      "Credex is a marketplace where startups buy discounted AI and cloud credits, and companies sell credits they won't use before they expire. Supported credits include AWS, Azure, GCP, OpenAI, Anthropic Claude, Gemini and GPU providers.",
  },
  {
    question: 'Is it safe to buy cloud credits on Credex?',
    answer:
      "Yes. Every deal runs through escrow. Sellers verify ownership and balance first, the buyer's payment is held until access is transferred and confirmed, and both sides sign a double-blind NDA.",
  },
  {
    question: 'How much can I save on cloud and AI credits?',
    answer:
      'Buyers typically save up to 50% compared with paying the provider directly for the same credits.',
  },
  {
    question: 'Do I need to change my code or API setup?',
    answer:
      'No. You get full control of the account, so your existing SDKs, API keys, endpoints and rate limits work as before.',
  },
  {
    question: 'Which credits can I sell?',
    answer:
      'AWS (including AWS Activate), Azure, GCP, OpenAI, MongoDB Atlas, Cursor, Lambda Labs and other AI and cloud credits.',
  },
] as const

export const OFFICES = [
  {
    country: 'UAE',
    lines: ['DSO-IFZA, IFZA Properties,', 'Dubai Silicon Oasis,', 'Dubai'],
  },
  {
    country: 'India',
    lines: ['We Work, DLF Forum,', 'Cyber City Phase-III,', 'Gurgaon - 122002'],
  },
  {
    country: 'USA',
    lines: ['8 The Green, Ste D,', 'Dover, Delaware 19901,', 'United States'],
  },
] as const
