import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { BarChart3, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { GroupBadge } from '@/components/group-badge'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { USER_STATUSES } from '@/features/users/constants'
import { useDebounce } from '@/hooks/use-debounce'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota, formatTimestamp } from '@/lib/format'

import { getUsersUsage, type UserUsageRow } from './api'

const PAGE_SIZE = 20

/** Admin tab: every user with all-time usage totals. */
export function UserUsage() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const keyword = useDebounce(search.trim(), 400)

  const query = useQuery({
    queryKey: ['pr', 'users-usage', keyword, page],
    queryFn: () =>
      getUsersUsage({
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
    { label: t('Users'), value: formatNumber(summary?.users ?? 0, locale) },
    {
      label: t('All-time requests'),
      value: formatNumber(summary?.request_count ?? 0, locale),
    },
    {
      label: t('All-time spend'),
      value: formatQuota(summary?.used_quota ?? 0),
    },
    { label: t('Total balance'), value: formatQuota(summary?.balance ?? 0) },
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
      id: 'group',
      header: t('Group'),
      cell: (row) => <GroupBadge group={row.group} className='font-normal' />,
    },
    {
      id: 'status',
      header: t('Status'),
      cell: (row) => {
        const status = USER_STATUSES[row.status as keyof typeof USER_STATUSES]
        return status ? (
          <StatusBadge
            label={t(status.labelKey)}
            variant={status.variant}
            copyable={false}
            className='font-normal'
          />
        ) : null
      },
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
      id: 'spent',
      header: t('Total spent'),
      className: 'text-right',
      cellClassName: 'text-right font-medium tabular-nums',
      cell: (row) => formatQuota(row.used_quota),
    },
    {
      id: 'balance',
      header: t('Balance'),
      className: 'text-right',
      cellClassName: 'text-muted-foreground text-right tabular-nums',
      cell: (row) => formatQuota(row.balance),
    },
    {
      id: 'last-used',
      header: t('Last used'),
      cellClassName: 'text-muted-foreground whitespace-nowrap',
      cell: (row) =>
        row.last_used_at ? formatTimestamp(row.last_used_at) : t('Never'),
    },
    {
      id: 'joined',
      header: t('Joined'),
      cellClassName: 'text-muted-foreground whitespace-nowrap',
      cell: (row) => (row.created_at ? formatTimestamp(row.created_at) : '-'),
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
          render={
            <Link
              to='/pr/user-usage/$userId'
              params={{ userId: String(row.user_id) }}
            />
          }
        >
          <BarChart3 />
          {t('View usage')}
        </Button>
      ),
    },
  ]

  return (
    <div className='space-y-4'>
      <div className='relative w-full sm:max-w-xs'>
        <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
        <Input
          aria-label={t('Search users')}
          placeholder={t('Search by username, name or email')}
          className='pl-8'
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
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
            emptyContent={t('No users found')}
          />
        </div>
      )}

      <div className='flex items-center justify-end gap-2 text-sm'>
        <span className='text-muted-foreground tabular-nums'>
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
  )
}
