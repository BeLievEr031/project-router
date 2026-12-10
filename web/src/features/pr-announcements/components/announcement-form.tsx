import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { handleServerError } from '@/lib/handle-server-error'

import { ANNOUNCEMENTS_QUERY_KEY, createAnnouncement } from '../api'

export function AnnouncementForm() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  const createMutation = useMutation({
    mutationFn: createAnnouncement,
    onSuccess: async () => {
      toast.success(t('Announcement published'))
      setTitle('')
      setBody('')
      await queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY })
    },
    onError: (error) =>
      handleServerError(error, t('Failed to publish announcement')),
  })

  return (
    <form
      className='space-y-3 rounded-lg border p-4'
      onSubmit={(event) => {
        event.preventDefault()
        createMutation.mutate({ title: title.trim(), body })
      }}
    >
      <Input
        aria-label={t('Title')}
        placeholder={t('Title')}
        value={title}
        maxLength={255}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Textarea
        aria-label={t('Message')}
        placeholder={t('Message')}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button
        type='submit'
        disabled={!title.trim() || createMutation.isPending}
      >
        {t('Publish')}
      </Button>
    </form>
  )
}
