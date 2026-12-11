import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { enUS, fr, ja, ru, vi, zhCN, zhTW } from 'react-day-picker/locale'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import dayjs from '@/lib/dayjs'

// The shared CompactDateTimeRangePicker uses datetime text inputs and
// DatePicker selects a single day; this composes the shared Calendar in
// range mode so admins can pick a from/to day on a calendar.

const calendarLocales = { en: enUS, zhCN, zhTW, fr, ru, ja, vi } as const

export type DayRange = { from: Date; to: Date }

const PRESETS = [
  { key: 'Today', range: () => ({ from: new Date(), to: new Date() }) },
  {
    key: 'Last 7 days',
    range: () => ({
      from: dayjs().subtract(6, 'day').toDate(),
      to: new Date(),
    }),
  },
  {
    key: 'Last 30 days',
    range: () => ({
      from: dayjs().subtract(29, 'day').toDate(),
      to: new Date(),
    }),
  },
  {
    key: 'This month',
    range: () => ({ from: dayjs().startOf('month').toDate(), to: new Date() }),
  },
  {
    key: 'Last month',
    range: () => ({
      from: dayjs().subtract(1, 'month').startOf('month').toDate(),
      to: dayjs().subtract(1, 'month').endOf('month').toDate(),
    }),
  },
  {
    key: 'Last 90 days',
    range: () => ({
      from: dayjs().subtract(89, 'day').toDate(),
      to: new Date(),
    }),
  },
  {
    key: 'Last 12 months',
    range: () => ({
      from: dayjs().subtract(11, 'month').startOf('month').toDate(),
      to: new Date(),
    }),
  },
  {
    key: 'This year',
    range: () => ({ from: dayjs().startOf('year').toDate(), to: new Date() }),
  },
] as const

type DateRangePickerProps = {
  value: DayRange
  onChange: (range: DayRange) => void
}

export function DateRangePicker(props: DateRangePickerProps) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange | undefined>(props.value)
  const calendarLocale =
    calendarLocales[i18n.language as keyof typeof calendarLocales] ?? enUS

  const apply = (range: DayRange) => {
    props.onChange(range)
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(props.value)
        setOpen(next)
      }}
    >
      <PopoverTrigger
        render={
          <Button variant='outline' className='justify-start font-normal' />
        }
      >
        <CalendarDays className='text-muted-foreground size-4' />
        {dayjs(props.value.from).format('YYYY-MM-DD')} ~{' '}
        {dayjs(props.value.to).format('YYYY-MM-DD')}
      </PopoverTrigger>
      <PopoverContent className='w-auto p-0' align='end'>
        <div className='flex flex-col sm:flex-row'>
          <div className='flex flex-wrap gap-1 border-b p-2 sm:w-36 sm:flex-col sm:border-r sm:border-b-0'>
            {PRESETS.map((preset) => (
              <Button
                key={preset.key}
                variant='ghost'
                size='sm'
                className='justify-start'
                onClick={() => apply(preset.range())}
              >
                {t(preset.key)}
              </Button>
            ))}
          </div>
          <div>
            <Calendar
              mode='range'
              numberOfMonths={2}
              selected={draft}
              onSelect={setDraft}
              defaultMonth={dayjs(props.value.to).subtract(1, 'month').toDate()}
              disabled={{ after: new Date() }}
              locale={calendarLocale}
            />
            <div className='flex items-center justify-end gap-2 border-t p-2'>
              <Button variant='ghost' size='sm' onClick={() => setOpen(false)}>
                {t('Cancel')}
              </Button>
              <Button
                size='sm'
                disabled={!draft?.from}
                onClick={() =>
                  draft?.from &&
                  apply({ from: draft.from, to: draft.to ?? draft.from })
                }
              >
                {t('Apply')}
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
