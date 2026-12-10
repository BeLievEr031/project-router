import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout'
import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import { useIsAdmin } from '@/hooks/use-admin'
import { formatTimestamp } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import {
  ANNOUNCEMENTS_QUERY_KEY,
  deleteAnnouncement,
  listAnnouncements,
} from './api'
import { AnnouncementForm } from './components/announcement-form'
import type { Announcement } from './types'

export function Announcements() {
  const { t } = useTranslation()
  const isAdmin = useIsAdmin()
  const queryClient = useQueryClient()
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null)

  const query = useQuery({
    queryKey: ANNOUNCEMENTS_QUERY_KEY,
    queryFn: listAnnouncements,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAnnouncement,
    onSuccess: async () => {
      toast.success(t('Announcement deleted'))
      setPendingDelete(null)
      await queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY })
    },
    onError: (error) => handleServerError(error, t('Delete failed')),
  })

  let content
  if (query.isPending) {
    content = <LoadingState />
  } else if (query.isError) {
    content = <ErrorState onRetry={() => query.refetch()} />
  } else if (query.data.length === 0) {
    content = <EmptyState title={t('No announcements yet')} />
  } else {
    content = (
      <ul className='space-y-3'>
        {query.data.map((item) => (
          <li key={item.id} className='rounded-lg border p-4'>
            <div className='flex items-start justify-between gap-3'>
              <div className='min-w-0'>
                <h2 className='font-semibold break-words'>{item.title}</h2>
                <p className='text-muted-foreground text-xs'>
                  {formatTimestamp(item.created_at)}
                </p>
              </div>
              {isAdmin && (
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setPendingDelete(item)}
                >
                  {t('Delete')}
                </Button>
              )}
            </div>
            {item.body && (
              <p className='mt-2 text-sm whitespace-pre-wrap'>{item.body}</p>
            )}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Announcements')}</SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <div className='space-y-4'>
          {isAdmin && <AnnouncementForm />}
          {content}
        </div>
      </SectionPageLayout.Content>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t('Delete announcement?')}
        desc={pendingDelete?.title ?? ''}
        destructive
        confirmText={t('Delete')}
        isLoading={deleteMutation.isPending}
        handleConfirm={() =>
          pendingDelete && deleteMutation.mutate(pendingDelete.id)
        }
      />
    </SectionPageLayout>
  )
}
