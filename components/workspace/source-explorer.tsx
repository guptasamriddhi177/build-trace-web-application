'use client'

import { AlertTriangle, Bookmark, ExternalLink, Loader2, Search, ShieldAlert } from 'lucide-react'
import { useMemo, useState, useTransition } from 'react'
import { searchMoreSources, updateSource } from '@/app/actions/investigations'
import { CATEGORY_META, categoryMeta } from '@/components/workspace/category-meta'
import { NODE_CATEGORIES, PROVIDER_LABELS, type NodeCategory, type Provider } from '@/lib/sources'
import { cn } from '@/lib/utils'
import type { WorkspaceJSON } from '@/lib/workspace-types'

export function SourceExplorer({
  ws,
  selectedId,
  onSelect,
  onChange,
}: {
  ws: WorkspaceJSON
  selectedId: string | null
  onSelect: (id: string) => void
  onChange: () => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | 'saved' | NodeCategory>('all')
  const [text, setText] = useState('')
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; msg: string } | null>(null)
  const [pending, start] = useTransition()

  const filtered = useMemo(() => {
    const t = text.trim().toLowerCase()
    return ws.sources.filter((s) => {
      if (category === 'saved' && !s.saved) return false
      if (category !== 'all' && category !== 'saved' && s.category !== category) return false
      if (t && !`${s.title} ${s.url ?? ''} ${s.publisher ?? ''}`.toLowerCase().includes(t)) return false
      return true
    })
  }, [ws.sources, category, text])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setStatus(null)
          start(async () => {
            const res = await searchMoreSources(ws.investigation.id, query)
            if (!res.ok) setStatus({ kind: 'error', msg: res.error })
            else {
              const failed = res.data?.failed.length ? ` Unavailable: ${res.data.failed.join(', ')}.` : ''
              setStatus({ kind: 'ok', msg: `Added ${res.data?.added ?? 0} new sources.${failed}` })
              setQuery('')
              onChange()
            }
          })
        }}
        className="flex flex-col gap-2 border-b border-border p-3 md:p-4"
      >
        <label htmlFor="more" className="text-xs font-medium">
          Find more sources
        </label>
        <div className="flex gap-2">
          <input
            id="more"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            required
            minLength={2}
            maxLength={300}
            placeholder="Search official and public indexes, or paste a URL"
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
          />
          <button type="submit" disabled={pending} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60">
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
            Search
          </button>
        </div>
        {status && (
          <p role={status.kind === 'error' ? 'alert' : 'status'} className={cn('text-xs', status.kind === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
            {status.msg}
          </p>
        )}
      </form>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2 md:px-4">
        {(['all', 'saved', ...NODE_CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={cn(
              'rounded border px-2 py-1 text-xs capitalize transition-colors',
              category === c ? 'border-primary/60 bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {c === 'all' || c === 'saved' ? c : CATEGORY_META[c].label}
          </button>
        ))}
        <label htmlFor="filter-text" className="sr-only">
          Filter sources
        </label>
        <input
          id="filter-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Filter"
          className="ml-auto h-7 w-36 rounded border border-input bg-background px-2 text-xs outline-none focus:border-primary"
        />
      </div>

      <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
        {filtered.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">No sources match this filter.</li>}
        {filtered.map((s) => {
          const meta = categoryMeta(s.category)
          const Icon = s.safetyFlag ? ShieldAlert : meta.icon
          return (
            <li key={s.id} className={cn('flex gap-3 px-3 py-3 md:px-4', selectedId === s.id && 'bg-accent/50')}>
              <Icon className="mt-0.5 size-4 shrink-0" style={{ color: s.safetyFlag ? 'var(--destructive)' : meta.color }} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => onSelect(s.id)} className="line-clamp-2 text-left text-sm font-medium hover:text-primary">
                  {s.title}
                </button>
                {s.url && !s.safetyFlag && <p className="truncate font-mono text-[11px] text-muted-foreground">{s.url}</p>}
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="font-mono uppercase tracking-wider">{s.safetyFlag ? 'withheld' : meta.label}</span>
                  <span>{PROVIDER_LABELS[s.provider as Provider] ?? s.provider}</span>
                  <span className="font-mono uppercase">{s.classification}</span>
                  {s.publishedAt && <span>{s.publishedAt}</span>}
                  {s.warnings.length > 0 && !s.safetyFlag && (
                    <span className="inline-flex items-center gap-1 text-warning">
                      <AlertTriangle className="size-3" aria-hidden="true" />
                      {s.warnings.length} attribution {s.warnings.length === 1 ? 'warning' : 'warnings'}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-start gap-1">
                <button
                  type="button"
                  disabled={Boolean(s.safetyFlag)}
                  aria-pressed={s.saved}
                  aria-label={s.saved ? 'Remove bookmark' : 'Save source'}
                  onClick={() => start(async () => void (await updateSource(ws.investigation.id, s.id, { saved: !s.saved }), onChange()))}
                  className={cn('inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent disabled:opacity-40', s.saved && 'text-primary')}
                >
                  <Bookmark className={cn('size-3.5', s.saved && 'fill-current')} />
                </button>
                {s.url && !s.safetyFlag && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    aria-label="Open original source"
                    className="inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
