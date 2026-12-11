import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDebounce } from '@/hooks/use-debounce'
import { toIntlLocale } from '@/i18n/languages'
import dayjs from '@/lib/dayjs'
import { formatNumber, formatQuota, formatTimestamp } from '@/lib/format'

import { getUserUsage, type UsageRange, type UserUsageRow } from './api'
import { DateRangePicker, type DayRange } from './components/date-range-picker'
import { UserModelDialog } from './components/user-model-dialog'

const PAGE_SIZE = 20

function toUsageRange(range: DayRange): UsageRange {
  return {
    start_timestamp: dayjs(range.from).startOf('day').unix(),
    end_timestamp: dayjs(range.to).endOf('day').unix(),
  }
}

/** Admin tab: usage per user for a date range, searchable by username. */
export function UserUsage() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [range, setRange] = useState<DayRange>(() => ({
    from: dayjs().subtract(6, 'day').toDate(),
    to: new Date(),
  }))
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selectedUser, setSelectedUser] = useState<UserUsageRow | null>(null)
  const keyword = useDebounce(search.trim(), 400)
  const usageRange = toUsageRange(range)
  const rangeLabel = `${dayjs(range.from).format('YYYY-MM-DD')} ~ ${dayjs(range.to).format('YYYY-MM-DD')}`

  const query = useQuery({
    queryKey: ['pr', 'user-usage', usageRange, keyword, page],
    queryFn: () =>
      getUserUsage({
        ...usageRange,
        keyword: keyword || undefined,
        p: page,
        page_size: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  })

  const summary = query.data?.summary
  const totalPages = Math.max(
    1,
    Math.ceil((query.data?.total ?? 0) / PAGE_SIZE)
  )

  const stats = [
    {
      label: t('Active users'),
      value: formatNumber(summary?.users ?? 0, locale),
    },
    {
      label: t('Requests'),
      value: formatNumber(summary?.request_count ?? 0, locale),
    },
    {
      label: t('Tokens'),
      value: formatNumber(summary?.token_used ?? 0, locale),
    },
    { label: t('Spent'), value: formatQuota(summary?.quota ?? 0) },
  ]

  const columns: StaticDataTableColumn<UserUsageRow>[] = [
    {
      id: 'user',
      header: t('User'),
      cell: (row) => (
        <div className='min-w-0'>
          <div className='truncate font-medium'>
            {row.display_name || row.username}
          </div>
          <div className='text-muted-foreground truncate text-xs'>
            @{row.username}
            {row.email ? ` · ${row.email}` : ''}
          </div>
        </div>
      ),
    },
    {
      id: 'requests',
      header: t('Requests'),
      className: 'text-right',
      cellClassName: 'text-right tabular-nums',
      cell: (row) => formatNumber(row.request_count, locale),
    },
    {
      id: 'tokens',
      header: t('Tokens'),
      className: 'text-right',
      cellClassName: 'text-right tabular-nums',
      cell: (row) => formatNumber(row.token_used, locale),
    },
    {
      id: 'models',
      header: t('Models'),
      className: 'text-right',
      cellClassName: 'text-right tabular-nums',
      cell: (row) => formatNumber(row.model_count, locale),
    },
    {
      id: 'spent',
      header: t('Spent'),
      className: 'text-right',
      cellClassName: 'text-right font-medium tabular-nums',
      cell: (row) => formatQuota(row.quota),
    },
    {
      id: 'balance',
      header: t('Balance'),
      className: 'text-right',
      cellClassName: 'text-right tabular-nums text-muted-foreground',
      cell: (row) => formatQuota(row.balance),
    },
    {
      id: 'last-used',
      header: t('Last used'),
      cellClassName: 'text-muted-foreground whitespace-nowrap',
      cell: (row) => formatTimestamp(row.last_used_at),
    },
    {
      id: 'actions',
      header: <span className='sr-only'>{t('Actions')}</span>,
      className: 'text-right',
      cellClassName: 'text-right',
      cell: (row) => (
        <Button
          variant='outline'
          size='sm'
          onClick={() => setSelectedUser(row)}
        >
          {t('By model')}
        </Button>
      ),
    },
  ]

  return (
    <div className='space-y-4'>
      <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
        <div className='relative w-full sm:max-w-xs'>
          <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
          <Input
            aria-label={t('Search by username')}
            placeholder={t('Search by username')}
            className='pl-8'
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </div>
        <DateRangePicker
          value={range}
          onChange={(next) => {
            setRange(next)
            setPage(1)
          }}
        />
      </div>

      <div className='grid grid-cols-2 overflow-hidden rounded-lg border lg:grid-cols-4'>
        {stats.map((stat) => (
          <div
            key={stat.label}
            className='border-b px-4 py-3 odd:border-r lg:border-r lg:border-b-0 lg:last:border-r-0'
          >
            <div className='text-muted-foreground text-xs'>{stat.label}</div>
            <div className='mt-1 text-lg font-semibold tabular-nums'>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : (
        <div className='overflow-x-auto rounded-lg border'>
          <StaticDataTable
            columns={columns}
            data={query.data?.items ?? []}
            getRowKey={(row) => row.user_id}
            empty={!query.isPending && (query.data?.items.length ?? 0) === 0}
            emptyContent={
              keyword
                ? t('No usage found for this username in the selected dates')
                : t('No usage in this period')
            }
          />
        </div>
      )}

      <div className='text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-sm'>
        <span>
          {t(
            'Usage is saved every few minutes, so the latest requests may take a moment to appear.'
          )}
        </span>
        <div className='flex items-center gap-2'>
          <span className='tabular-nums'>
            {t('Page {{page}} of {{total}}', { page, total: totalPages })}
          </span>
          <Button
            variant='outline'
            size='icon-sm'
            aria-label={t('Previous page')}
            disabled={page <= 1 || query.isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant='outline'
            size='icon-sm'
            aria-label={t('Next page')}
            disabled={page >= totalPages || query.isFetching}
            onClick={() => setPage((p) => p + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <UserModelDialog
        user={selectedUser}
        range={usageRange}
        rangeLabel={rangeLabel}
        onOpenChange={(open) => !open && setSelectedUser(null)}
      />
    </div>
  )
}
