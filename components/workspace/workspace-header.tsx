'use client'

import { Check, FileDown, KeyRound, Lock, Pencil, Pin, PinOff, Trash2, X } from 'lucide-react'
import { useState, useTransition } from 'react'
import { deleteInvestigation, lockNow, setAccessCode, updateInvestigation } from '@/app/actions/investigations'
import { cn } from '@/lib/utils'
import type { WorkspaceJSON } from '@/lib/workspace-types'

const STATUSES = ['active', 'paused', 'concluded', 'archived'] as const

export function WorkspaceHeader({ ws, onChange }: { ws: WorkspaceJSON; onChange: () => void }) {
  const inv = ws.investigation
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(inv.title)
  const [panel, setPanel] = useState<'none' | 'code'>('none')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const run = (fn: () => Promise<{ ok: boolean; error?: string } | void>, success?: string) =>
    start(async () => {
      const res = await fn()
      if (res && 'ok' in res && !res.ok) setMessage(res.error ?? 'Something went wrong')
      else {
        setMessage(success ?? null)
        onChange()
      }
    })

  const findings = ws.notes.filter((n) => n.important).length
  const saved = ws.sources.filter((s) => s.saved).length
  const created = new Date(inv.createdAt)
  const iconBtn =
    'inline-flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50'

  return (
    <header className="border-b border-border">
      <div className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-start md:justify-between md:px-6">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-primary">
            Investigation · {inv.inputType}
          </p>
          {editing ? (
            <form
              className="mt-1 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                run(async () => {
                  const r = await updateInvestigation(inv.id, { title })
                  if (r.ok) setEditing(false)
                  return r
                })
              }}
            >
              <label htmlFor="inv-title" className="sr-only">
                Investigation title
              </label>
              <input
                id="inv-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                autoFocus
                className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-lg font-semibold outline-none focus:border-primary"
              />
              <button type="submit" className={iconBtn} aria-label="Save title">
                <Check className="size-4" />
              </button>
              <button type="button" className={iconBtn} aria-label="Cancel" onClick={() => setEditing(false)}>
                <X className="size-4" />
              </button>
            </form>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <h1 className="line-clamp-2 text-lg font-semibold tracking-tight md:text-xl">{inv.title}</h1>
              <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-muted-foreground hover:text-foreground" aria-label="Edit title">
                <Pencil className="size-3.5" />
              </button>
            </div>
          )}
          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <div className="flex gap-1.5">
              <dt>Created</dt>
              <dd className="font-mono text-foreground">{created.toLocaleDateString('en-US', { dateStyle: 'medium' })}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Sources</dt>
              <dd className="font-mono text-foreground">{ws.sources.length}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Saved</dt>
              <dd className="font-mono text-foreground">{saved}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Links</dt>
              <dd className="font-mono text-foreground">{ws.connections.length}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Findings</dt>
              <dd className="font-mono text-foreground">{findings}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Notes</dt>
              <dd className="font-mono text-foreground">{ws.notes.length}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="inv-status" className="sr-only">
            Research status
          </label>
          <select
            id="inv-status"
            value={inv.status}
            disabled={pending}
            onChange={(e) => run(() => updateInvestigation(inv.id, { status: e.target.value }))}
            className="h-8 rounded-md border border-border bg-background px-2 font-mono text-xs uppercase tracking-wider outline-none focus:border-primary"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={cn(iconBtn, inv.pinned && 'border-primary/50 text-primary')}
            aria-label={inv.pinned ? 'Remove from saved investigations' : 'Save investigation'}
            aria-pressed={inv.pinned}
            disabled={pending}
            onClick={() => run(() => updateInvestigation(inv.id, { pinned: !inv.pinned }))}
          >
            {inv.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
          </button>
          <button
            type="button"
            className={cn(iconBtn, inv.locked && 'border-warning/50 text-warning')}
            aria-label="Access code settings"
            aria-expanded={panel === 'code'}
            onClick={() => setPanel(panel === 'code' ? 'none' : 'code')}
          >
            <KeyRound className="size-4" />
          </button>
          {inv.locked && (
            <button
              type="button"
              className={iconBtn}
              aria-label="Lock now"
              disabled={pending}
              onClick={() => run(() => lockNow(inv.id))}
            >
              <Lock className="size-4" />
            </button>
          )}
          <a href={`/api/investigations/${inv.id}/report?format=md`} className={cn(iconBtn, 'w-auto gap-1.5 px-2.5 text-xs')} download>
            <FileDown className="size-4" aria-hidden="true" />
            Report
          </a>
          <a href={`/api/investigations/${inv.id}/report?format=json`} className={cn(iconBtn, 'w-auto px-2.5 font-mono text-xs')} download>
            JSON
          </a>
          <button
            type="button"
            className={cn(iconBtn, 'hover:border-destructive/50 hover:text-destructive')}
            aria-label="Delete investigation"
            disabled={pending}
            onClick={() => {
              if (confirm('Delete this investigation and all its sources, notes and analyses?')) run(() => deleteInvestigation(inv.id))
            }}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      {panel === 'code' && (
        <form
          className="flex flex-col gap-2 border-t border-border bg-muted/30 px-4 py-3 text-sm md:flex-row md:items-center md:px-6"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              const r = await setAccessCode(inv.id, code)
              if (r.ok) setCode('')
              return r
            }, 'Access code saved.')
          }}
        >
          <p className="text-muted-foreground md:mr-auto">
            {inv.locked ? 'Protected with an access code.' : 'Not protected.'} Codes are stored as salted hashes.
          </p>
          <label htmlFor="new-code" className="sr-only">
            New access code
          </label>
          <input
            id="new-code"
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            minLength={4}
            maxLength={64}
            required
            autoComplete="new-password"
            placeholder={inv.locked ? 'New access code' : 'Set access code'}
            className="h-8 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
          />
          <button type="submit" disabled={pending} className="h-8 rounded-md bg-primary px-3 font-medium text-primary-foreground disabled:opacity-60">
            {inv.locked ? 'Change code' : 'Set code'}
          </button>
          {inv.locked && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setAccessCode(inv.id, null), 'Access code removed.')}
              className="h-8 rounded-md border border-border px-3 text-muted-foreground hover:text-foreground"
            >
              Remove code
            </button>
          )}
        </form>
      )}
      {message && (
        <p role="status" className="border-t border-border px-4 py-2 text-xs text-muted-foreground md:px-6">
          {message}
        </p>
      )}
    </header>
  )
}
