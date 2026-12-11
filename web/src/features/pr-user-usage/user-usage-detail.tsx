import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { GroupBadge } from '@/components/group-badge'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toIntlLocale } from '@/i18n/languages'
import dayjs from '@/lib/dayjs'
import { formatNumber, formatQuota, formatTimestamp } from '@/lib/format'

import {
  getUserUsageSeries,
  type UsageGranularity,
  type UsageModelRow,
} from './api'
import { DateRangePicker, type DayRange } from './components/date-range-picker'
import { UsageBarChart } from './components/usage-bar-chart'

type Metric = 'quota' | 'request_count' | 'token_used'

const METRICS: { value: Metric; labelKey: string }[] = [
  { value: 'quota', labelKey: 'Spent' },
  { value: 'request_count', labelKey: 'Requests' },
  { value: 'token_used', labelKey: 'Tokens' },
]

function defaultRange(granularity: UsageGranularity): DayRange {
  if (granularity === 'month') {
    return {
      from: dayjs().subtract(11, 'month').startOf('month').toDate(),
      to: new Date(),
    }
  }
  return { from: dayjs().subtract(29, 'day').toDate(), to: new Date() }
}

function StatTile(props: { label: string; value: string }) {
  return (
    <div className='px-4 py-3'>
      <div className='text-muted-foreground text-xs'>{props.label}</div>
      <div className='mt-1 text-lg font-semibold tabular-nums'>
        {props.value}
      </div>
    </div>
  )
}

/** Dedicated usage page for one user: bar chart by day or month over a chosen range. */
export function UserUsageDetail(props: { userId: number }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [granularity, setGranularity] = useState<UsageGranularity>('day')
  const [metric, setMetric] = useState<Metric>('quota')
  const [range, setRange] = useState<DayRange>(() => defaultRange('day'))

  const params = {
    start_timestamp: dayjs(range.from).startOf('day').unix(),
    end_timestamp: dayjs(range.to).endOf('day').unix(),
    granularity,
  }
  const query = useQuery({
    queryKey: ['pr', 'user-usage-series', props.userId, params],
    queryFn: () => getUserUsageSeries(props.userId, params),
    placeholderData: keepPreviousData,
  })
  const data = query.data
  const user = data?.user

  const formatMetric = useCallback(
    (value: number) =>
      metric === 'quota' ? formatQuota(value) : formatNumber(value, locale),
    [metric, locale]
  )
  const chartData = useMemo(
    () =>
      (data?.buckets ?? []).map((bucket) => ({
        period:
          granularity === 'month'
            ? dayjs(`${bucket.period}-01`).format('MMM YYYY')
            : dayjs(bucket.period).format('MMM D'),
        value: bucket[metric],
      })),
    [data?.buckets, granularity, metric]
  )

  const modelColumns: StaticDataTableColumn<UsageModelRow>[] = [
    { id: 'model', header: t('Model'), cell: (row) => row.model_name },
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
      header: t('Spent'),
      className: 'text-right',
      cellClassName: 'text-right font-medium tabular-nums',
      cell: (row) => formatQuota(row.quota),
    },
  ]

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('User Usage')}</SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <div className='space-y-4'>
          <Button
            variant='ghost'
            size='sm'
            className='-ml-2'
            render={
              <Link
                to='/dashboard/$section'
                params={{ section: 'user-usage' }}
              />
            }
          >
            <ArrowLeft />
            {t('All users')}
          </Button>

          {query.isError ? (
            <ErrorState onRetry={() => query.refetch()} />
          ) : (
            <>
              <div className='rounded-lg border'>
                <div className='flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3'>
                  {user ? (
                    <>
                      <span className='text-lg font-semibold'>
                        {user.display_name || user.username}
                      </span>
                      <span className='text-muted-foreground text-sm'>
                        @{user.username}
                        {user.email ? ` · ${user.email}` : ''}
                      </span>
                      <GroupBadge group={user.group} className='font-normal' />
                    </>
                  ) : (
                    <Skeleton className='h-7 w-64' />
                  )}
                </div>
                <div className='grid grid-cols-2 divide-x lg:grid-cols-4'>
                  <StatTile
                    label={t('All-time spend')}
                    value={formatQuota(user?.used_quota ?? 0)}
                  />
                  <StatTile
                    label={t('All-time requests')}
                    value={formatNumber(user?.request_count ?? 0, locale)}
                  />
                  <StatTile
                    label={t('Balance')}
                    value={formatQuota(user?.balance ?? 0)}
                  />
                  <StatTile
                    label={t('Joined')}
                    value={
                      user?.created_at ? formatTimestamp(user.created_at) : '-'
                    }
                  />
                </div>
              </div>

              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Tabs
                    value={granularity}
                    onValueChange={(value) => {
                      const next = value as UsageGranularity
                      setGranularity(next)
                      setRange(defaultRange(next))
                    }}
                  >
                    <TabsList>
                      <TabsTrigger value='day'>{t('Daily')}</TabsTrigger>
                      <TabsTrigger value='month'>{t('Monthly')}</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Tabs
                    value={metric}
                    onValueChange={(value) => setMetric(value as Metric)}
                  >
                    <TabsList>
                      {METRICS.map((m) => (
                        <TabsTrigger key={m.value} value={m.value}>
                          {t(m.labelKey)}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </div>
                <DateRangePicker value={range} onChange={setRange} />
              </div>

              <div className='grid grid-cols-3 divide-x rounded-lg border'>
                <StatTile
                  label={t('Spent in period')}
                  value={formatQuota(data?.totals.quota ?? 0)}
                />
                <StatTile
                  label={t('Requests in period')}
                  value={formatNumber(data?.totals.request_count ?? 0, locale)}
                />
                <StatTile
                  label={t('Tokens in period')}
                  value={formatNumber(data?.totals.token_used ?? 0, locale)}
                />
              </div>

              <div className='rounded-lg border'>
                <div className='border-b px-4 py-3 text-sm font-semibold'>
                  {t(
                    METRICS.find((m) => m.value === metric)?.labelKey ?? 'Spent'
                  )}{' '}
                  {granularity === 'month' ? t('per month') : t('per day')}
                </div>
                <div className='h-80 p-2'>
                  <UsageBarChart
                    data={chartData}
                    loading={query.isPending}
                    metricLabel={t(
                      METRICS.find((m) => m.value === metric)?.labelKey ??
                        'Spent'
                    )}
                    formatValue={formatMetric}
                  />
                </div>
              </div>

              <div className='overflow-x-auto rounded-lg border'>
                <div className='border-b px-4 py-3 text-sm font-semibold'>
                  {t('Usage by model in period')}
                </div>
                <StaticDataTable
                  columns={modelColumns}
                  data={data?.models ?? []}
                  getRowKey={(row) => row.model_name}
                  empty={!query.isPending && (data?.models.length ?? 0) === 0}
                  emptyContent={t('No usage in this period')}
                />
              </div>

              <p className='text-muted-foreground text-xs'>
                {t(
                  'Usage is saved every few minutes, so the latest requests may take a moment to appear.'
                )}
              </p>
            </>
          )}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
