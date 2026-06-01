import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics } from '@/lib/telegram'
import { Button, Card, Spinner, Tag } from '@/components/ui'
import { formatR } from '@/lib/format'
import { DEFAULT_MISTAKE_TAGS } from '@shared/types'
import type { ApiTrade } from '@/lib/api'

export function ReviewPage() {
  const trades = useQuery({ queryKey: ['trades'], queryFn: () => api.listTrades() })
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.getSettings })

  const queue = (trades.data?.trades ?? []).filter((t) => t.status !== 'open' && !t.reviewedAt)
  const mistakeTags = settings.data?.mistakeTags?.length
    ? settings.data.mistakeTags
    : [...DEFAULT_MISTAKE_TAGS]

  if (trades.isLoading) return <Spinner label="Loading review queue…" />

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">Review</h1>
      {queue.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-dim">Nothing to review. Clean slate. ✓</p>
      ) : (
        queue.map((t) => <ReviewCard key={t.id} trade={t} mistakeTags={mistakeTags} />)
      )}
    </div>
  )
}

function ReviewCard({ trade, mistakeTags }: { trade: ApiTrade; mistakeTags: string[] }) {
  const qc = useQueryClient()
  const [followed, setFollowed] = useState<boolean | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [lesson, setLesson] = useState('')

  const submit = useMutation({
    mutationFn: () =>
      api.updateTrade(trade.id, {
        followedPlan: followed ?? false,
        mistakeTags: tags,
        lesson,
      }),
    onSuccess: () => {
      haptics.success()
      qc.invalidateQueries({ queryKey: ['trades'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
  })

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-ink">
          {trade.instrument} <span className="text-ink-dim">· {trade.direction}</span>
        </span>
        <span className={`num ${trade.status === 'win' ? 'text-win' : 'text-loss'}`}>
          {formatR(trade.realizedR)}
        </span>
      </div>

      {trade.screenshotUrl && (
        <a href={trade.screenshotUrl} target="_blank" rel="noreferrer">
          <img
            src={trade.screenshotUrl}
            alt="Trade chart"
            className="max-h-40 w-full rounded-lg border border-border object-cover"
          />
        </a>
      )}

      <div>
        <div className="mb-1 text-xs uppercase tracking-wide text-ink-dim">Did you follow your plan?</div>
        <div className="grid grid-cols-2 gap-2">
          <Tag active={followed === true} onClick={() => setFollowed(true)}>
            Yes
          </Tag>
          <Tag active={followed === false} tone="warn" onClick={() => setFollowed(false)}>
            No
          </Tag>
        </div>
      </div>

      {followed === false && (
        <div className="flex flex-wrap gap-2">
          {mistakeTags.map((tag) => (
            <Tag
              key={tag}
              tone="warn"
              active={tags.includes(tag)}
              onClick={() =>
                setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]))
              }
            >
              {tag}
            </Tag>
          ))}
        </div>
      )}

      <label className="block">
        <span className="mb-1 block text-xs uppercase tracking-wide text-ink-dim">Lesson</span>
        <input
          value={lesson}
          onChange={(e) => setLesson(e.target.value)}
          placeholder="One line…"
          className="w-full rounded-xl border border-border bg-surface-2 px-3 py-3 text-ink outline-none placeholder:text-ink-faint focus:border-gold-dim"
        />
      </label>

      <Button
        className="w-full"
        disabled={followed === null || submit.isPending}
        onClick={() => submit.mutate()}
      >
        {submit.isPending ? 'Saving…' : 'Mark reviewed'}
      </Button>
    </Card>
  )
}
