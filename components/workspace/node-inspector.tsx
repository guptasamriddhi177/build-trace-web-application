'use client'

import { ArrowLeft, ArrowRight, Bookmark, ExternalLink, MousePointerClick, ShieldAlert, Trash2, Unlink, X } from 'lucide-react'
import { useState, useTransition } from 'react'
import { addNote, createConnection, deleteConnection, deleteSource, updateSource } from '@/app/actions/investigations'
import { CATEGORY_META, categoryMeta } from '@/components/workspace/category-meta'
import { Credibility } from '@/components/workspace/credibility'
import { NODE_CATEGORIES, type NodeCategory } from '@/lib/sources'
import { cn } from '@/lib/utils'
import { LINK_LABELS, type SourceJSON, type WorkspaceJSON } from '@/lib/workspace-types'

export function NodeInspector({
  ws,
  source,
  onNavigate,
  onChange,
  onClose,
}: {
  ws: WorkspaceJSON
  source: SourceJSON | null
  onNavigate: (id: string) => void
  onChange: () => void
  onClose: () => void
}) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [target, setTarget] = useState('')
  const [label, setLabel] = useState('related to')
  const [noteText, setNoteText] = useState('')

  if (!source) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <MousePointerClick className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">Select a source</p>
        <p className="text-xs text-muted-foreground">Click a node or source to inspect its attribution, references and connections.</p>
      </div>
    )
  }

  const inv = ws.investigation.id
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => {
    setError(null)
    start(async () => {
      const res = await fn()
      if (!res.ok) setError(res.error ?? 'Something went wrong')
      else after?.()
      onChange()
    })
  }

  const byId = new Map(ws.sources.map((s) => [s.id, s]))
  const links = ws.connections
    .filter((c) => c.sourceId === source.id || c.targetId === source.id)
    .map((c) => {
      const outgoing = c.sourceId === source.id
      return { c, outgoing, other: byId.get(outgoing ? c.targetId : c.sourceId) }
    })
    .filter((l) => l.other)
  const meta = categoryMeta(source.category)
  const sourceNotes = ws.notes.filter((n) => n.sourceId === source.id)

  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {source.safetyFlag ? <ShieldAlert className="size-3 text-destructive" aria-hidden="true" /> : <meta.icon className="size-3" style={{ color: meta.color }} aria-hidden="true" />}
            {source.safetyFlag ? 'Withheld for safety' : meta.label}
          </p>
          <h2 className="mt-1 text-sm font-semibold leading-snug">{source.title}</h2>
          {source.url && !source.safetyFlag && (
            <a href={source.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 flex items-center gap-1 break-all text-xs text-primary hover:underline">
              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              {source.url}
            </a>
          )}
        </div>
        <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label="Close inspector">
          <X className="size-4" />
        </button>
      </div>

      {source.safetyFlag ? (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{source.warnings[0] ?? 'This source was withheld by TRACE safety screening. Its content is not displayed.'}</p>
        </div>
      ) : (
        source.snippet && <p className="text-xs leading-relaxed text-muted-foreground">{source.snippet}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || Boolean(source.safetyFlag)}
          aria-pressed={source.saved}
          onClick={() => run(() => updateSource(inv, source.id, { saved: !source.saved }))}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors disabled:opacity-50',
            source.saved ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border hover:bg-accent',
          )}
        >
          <Bookmark className={cn('size-3.5', source.saved && 'fill-current')} aria-hidden="true" />
          {source.saved ? 'Saved' : 'Save source'}
        </button>
        <label htmlFor="insp-cat" className="sr-only">
          Node type
        </label>
        <select
          id="insp-cat"
          value={source.category}
          disabled={pending}
          onChange={(e) => run(() => updateSource(inv, source.id, { category: e.target.value as NodeCategory }))}
          className="h-8 rounded-md border border-border bg-background px-2 text-xs outline-none focus:border-primary"
        >
          {NODE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </select>
        <label htmlFor="insp-class" className="sr-only">
          Classification
        </label>
        <select
          id="insp-class"
          value={source.classification}
          disabled={pending}
          onChange={(e) => run(() => updateSource(inv, source.id, { classification: e.target.value }))}
          className="h-8 rounded-md border border-border bg-background px-2 text-xs outline-none focus:border-primary"
        >
          <option value="primary">Primary</option>
          <option value="secondary">Secondary</option>
          <option value="unknown">Unclassified</option>
        </select>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm('Remove this source and its connections?')) run(() => deleteSource(inv, source.id), onClose)
          }}
          className="ml-auto inline-flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:border-destructive/50 hover:text-destructive"
          aria-label="Remove source"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      {!source.safetyFlag && <Credibility source={source} />}

      <section aria-labelledby="links-title" className="flex flex-col gap-2">
        <h3 id="links-title" className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Connections ({links.length})
        </h3>
        {links.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">Not connected to other sources yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {links.map(({ c, outgoing, other }) => (
              <li key={c.id} className="group flex items-center gap-2 rounded px-1 py-1 hover:bg-accent/50">
                {outgoing ? <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-label="outgoing" /> : <ArrowLeft className="size-3 shrink-0 text-muted-foreground" aria-label="incoming" />}
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{c.label}</span>
                <button type="button" onClick={() => onNavigate(other!.id)} className="min-w-0 flex-1 truncate text-left text-xs hover:text-primary">
                  {other!.title}
                </button>
                <button
                  type="button"
                  onClick={() => run(() => deleteConnection(inv, c.id))}
                  className="text-muted-foreground opacity-0 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                  aria-label={`Remove connection to ${other!.title}`}
                >
                  <Unlink className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex flex-col gap-2 rounded-md border border-border p-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (target) run(() => createConnection(inv, source.id, target, label), () => setTarget(''))
          }}
        >
          <p className="text-xs font-medium">Connect to another source</p>
          <div className="flex gap-2">
            <label htmlFor="conn-label" className="sr-only">
              Relationship
            </label>
            <select id="conn-label" value={label} onChange={(e) => setLabel(e.target.value)} className="h-8 rounded border border-border bg-background px-1.5 text-xs">
              {LINK_LABELS.filter((l) => l !== 'discovered from').map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <label htmlFor="conn-target" className="sr-only">
              Target source
            </label>
            <select id="conn-target" value={target} onChange={(e) => setTarget(e.target.value)} className="h-8 min-w-0 flex-1 rounded border border-border bg-background px-1.5 text-xs">
              <option value="">Choose source</option>
              {ws.sources
                .filter((s) => s.id !== source.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title.slice(0, 70)}
                  </option>
                ))}
            </select>
          </div>
          <button type="submit" disabled={!target || pending} className="h-8 rounded bg-primary text-xs font-medium text-primary-foreground disabled:opacity-50">
            Connect
          </button>
        </form>
      </section>

      <section aria-labelledby="snotes-title" className="flex flex-col gap-2">
        <h3 id="snotes-title" className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Notes on this source ({sourceNotes.length})
        </h3>
        {sourceNotes.map((n) => (
          <p key={n.id} className="rounded border border-border px-2 py-1.5 text-xs">
            <span className="mr-1.5 font-mono text-[10px] uppercase text-muted-foreground">{n.kind}</span>
            {n.content}
          </p>
        ))}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (noteText.trim()) run(() => addNote(inv, { content: noteText, kind: 'observation', sourceId: source.id }), () => setNoteText(''))
          }}
        >
          <label htmlFor="snote" className="sr-only">
            Add observation
          </label>
          <input
            id="snote"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add an observation"
            className="h-8 min-w-0 flex-1 rounded border border-input bg-background px-2 text-xs outline-none focus:border-primary"
          />
          <button type="submit" disabled={pending} className="h-8 rounded border border-border px-2.5 text-xs hover:bg-accent">
            Add
          </button>
        </form>
      </section>
    </div>
  )
}
