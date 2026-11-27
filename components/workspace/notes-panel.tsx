'use client'

import { Link2, Loader2, NotebookPen, Star, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { addNote, deleteNote, updateNote } from '@/app/actions/investigations'
import { cn } from '@/lib/utils'
import type { WorkspaceJSON } from '@/lib/workspace-types'

const KINDS = [
  { id: 'note', label: 'Note' },
  { id: 'observation', label: 'Observation' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'finding', label: 'Finding' },
] as const

type Kind = (typeof KINDS)[number]['id']

export function NotesPanel({ ws, onChange, onOpenSource }: { ws: WorkspaceJSON; onChange: () => void; onOpenSource: (id: string) => void }) {
  const [content, setContent] = useState('')
  const [kind, setKind] = useState<Kind>('note')
  const [sourceId, setSourceId] = useState('')
  const [filter, setFilter] = useState<'all' | 'important' | Kind>('all')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const inv = ws.investigation.id
  const titles = new Map(ws.sources.map((s) => [s.id, s.title]))

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      setError(null)
      const r = await fn()
      if (!r.ok) setError(r.error ?? 'Something went wrong')
      else after?.()
      onChange()
    })

  const notes = ws.notes.filter((n) => (filter === 'all' ? true : filter === 'important' ? n.important : n.kind === filter))

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 overflow-y-auto p-4 md:p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(
            () => addNote(inv, { content, kind, sourceId: sourceId || null }),
            () => {
              setContent('')
              setSourceId('')
            },
          )
        }}
        className="flex flex-col gap-3 rounded-lg border border-border p-4"
      >
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Entry type">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={kind === k.id}
              onClick={() => setKind(k.id)}
              className={cn(
                'rounded border px-2.5 py-1 text-xs transition-colors',
                kind === k.id ? 'border-primary/60 bg-primary/10' : 'border-border text-muted-foreground hover:text-foreground',
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
        <label htmlFor="note-content" className="sr-only">
          Note content
        </label>
        <textarea
          id="note-content"
          rows={4}
          maxLength={5000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
          placeholder={kind === 'finding' ? 'State the finding and what supports it' : 'Write a note, observation or piece of evidence'}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="note-source" className="sr-only">
            Attach to source
          </label>
          <select
            id="note-source"
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm"
          >
            <option value="">Not attached to a source</option>
            {ws.sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title.slice(0, 80)}
              </option>
            ))}
          </select>
          <button type="submit" disabled={pending} className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Save {KINDS.find((k) => k.id === kind)?.label.toLowerCase()}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </form>

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'important', ...KINDS.map((k) => k.id)] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              'rounded border px-2 py-1 text-xs capitalize',
              filter === f ? 'border-primary/60 bg-primary/10' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {notes.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-12 text-center">
          <NotebookPen className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">No entries here yet.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((n) => (
            <li key={n.id} className={cn('rounded-lg border p-4', n.important ? 'border-primary/40 bg-primary/5' : 'border-border')}>
              <div className="mb-2 flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{n.kind}</span>
                <time dateTime={n.createdAt} className="text-[11px] text-muted-foreground">
                  {new Date(n.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={n.important}
                    aria-label={n.important ? 'Unmark as key finding' : 'Mark as key finding'}
                    onClick={() => run(() => updateNote(inv, n.id, { important: !n.important }))}
                    className={cn('inline-flex size-7 items-center justify-center rounded hover:bg-accent', n.important ? 'text-primary' : 'text-muted-foreground')}
                  >
                    <Star className={cn('size-3.5', n.important && 'fill-current')} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => run(() => deleteNote(inv, n.id))}
                    className="inline-flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{n.content}</p>
              {n.sourceId && titles.has(n.sourceId) && (
                <button type="button" onClick={() => onOpenSource(n.sourceId!)} className="mt-2 inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
                  <Link2 className="size-3" aria-hidden="true" />
                  {titles.get(n.sourceId)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
