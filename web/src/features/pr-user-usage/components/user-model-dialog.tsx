import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { Dialog } from '@/components/dialog'
import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota } from '@/lib/format'

import {
  getUserModelUsage,
  type ModelUsageRow,
  type UsageRange,
  type UserUsageRow,
} from '../api'

type UserModelDialogProps = {
  user: UserUsageRow | null
  range: UsageRange
  rangeLabel: string
  onOpenChange: (open: boolean) => void
}

export function UserModelDialog(props: UserModelDialogProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const userId = props.user?.user_id

  const query = useQuery({
    queryKey: ['pr', 'user-usage', 'models', userId, props.range],
    queryFn: () => getUserModelUsage(userId as number, props.range),
    enabled: userId != null,
  })

  const columns: StaticDataTableColumn<ModelUsageRow>[] = [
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
      id: 'quota',
      header: t('Spent'),
      className: 'text-right',
      cellClassName: 'text-right tabular-nums',
      cell: (row) => formatQuota(row.quota),
    },
  ]

  let body
  if (query.isPending) {
    body = <LoadingState />
  } else if (query.isError) {
    body = <ErrorState onRetry={() => query.refetch()} />
  } else {
    body = (
      <StaticDataTable
        columns={columns}
        data={query.data}
        getRowKey={(row) => row.model_name}
        empty={query.data.length === 0}
        emptyContent={t('No usage in this period')}
      />
    )
  }

  return (
    <Dialog
      open={props.user !== null}
      onOpenChange={props.onOpenChange}
      title={props.user?.display_name || props.user?.username || ''}
      description={`@${props.user?.username ?? ''} · ${props.rangeLabel}`}
      contentClassName='sm:max-w-2xl'
    >
      {body}
    </Dialog>
  )
}
