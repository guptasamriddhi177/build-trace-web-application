'use client'

import { Loader2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { addNode } from '@/app/actions/investigations'
import { CATEGORY_META } from '@/components/workspace/category-meta'
import { NODE_CATEGORIES, type NodeCategory } from '@/lib/sources'

export function AddNodeForm({ investigationId, onDone }: { investigationId: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [category, setCategory] = useState<NodeCategory>('claim')
  const [snippet, setSnippet] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const field = 'h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus:border-primary'

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const res = await addNode(investigationId, { title, url, category, snippet: snippet || undefined })
          if (res.ok) onDone()
          else setError(res.error)
        })
      }}
      className="flex flex-col gap-2"
    >
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="sr-only" htmlFor="node-title">
          Node title
        </label>
        <input id="node-title" required maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, claim or organization" className={field} />
        <label className="sr-only" htmlFor="node-url">
          URL (optional)
        </label>
        <input id="node-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https:// (optional)" className={field} />
        <label className="sr-only" htmlFor="node-cat">
          Node type
        </label>
        <select id="node-cat" value={category} onChange={(e) => setCategory(e.target.value as NodeCategory)} className={field}>
          {NODE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </select>
      </div>
      <label className="sr-only" htmlFor="node-snippet">
        Description
      </label>
      <textarea
        id="node-snippet"
        rows={2}
        maxLength={2000}
        value={snippet}
        onChange={(e) => setSnippet(e.target.value)}
        placeholder="Description or quoted claim (optional)"
        className="rounded-md border border-input bg-background px-2 py-1.5 text-sm outline-none focus:border-primary"
      />
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex h-8 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60">
          {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          Add to graph
        </button>
        {url && <p className="text-xs text-muted-foreground">The URL will be retrieved server-side for attribution metadata.</p>}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </form>
  )
}
