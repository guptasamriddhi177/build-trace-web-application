'use client'

import { BrainCircuit, CheckCircle2, HelpCircle, Loader2, MessageSquareQuote, SearchX, ShieldAlert, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { AnalysisJSON, WorkspaceJSON } from '@/lib/workspace-types'

const ACTIONS = [
  { kind: 'summary', label: 'Summarize sources' },
  { kind: 'compare', label: 'Compare claims' },
  { kind: 'contradictions', label: 'Find contradictions' },
  { kind: 'gaps', label: 'Find missing information' },
  { kind: 'relationships', label: 'Explain relationships' },
  { kind: 'report', label: 'Investigation summary' },
  { kind: 'questions', label: 'Suggest questions' },
] as const

const CLAIM_STATUS: Record<string, string> = {
  'single-source': 'border-border text-muted-foreground',
  corroborated: 'border-success/50 text-success',
  contested: 'border-destructive/50 text-destructive',
  unattributed: 'border-warning/50 text-warning',
}

export function AnalysisPanel({ ws, onChange, onOpenSource }: { ws: WorkspaceJSON; onChange: () => void; onOpenSource: (id: string) => void }) {
  const [running, setRunning] = useState<string | null>(null)
  const [focus, setFocus] = useState('')
  const [error, setError] = useState<string | null>(null)
  const usable = ws.sources.filter((s) => !s.safetyFlag).length

  const run = async (kind: string) => {
    setRunning(kind)
    setError(null)
    try {
      const res = await fetch(`/api/investigations/${ws.investigation.id}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, focus: focus.trim() || undefined }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) setError(body.error ?? 'Analysis failed')
      else onChange()
    } catch {
      setError('Network error. Try again.')
    } finally {
      setRunning(null)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 overflow-y-auto p-4 md:p-6">
      <section className="flex flex-col gap-3 rounded-lg border border-border p-4">
        <div className="flex items-center gap-2">
          <BrainCircuit className="size-4 text-cyan" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Research assistant</h2>
          <span className="ml-auto font-mono text-[11px] text-muted-foreground">{usable} sources in context</span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          The assistant reads source metadata and excerpts, your connections and notes. Output is separated into metadata facts, claims made by
          sources, and AI interpretation. Nothing it says has been independently verified.
        </p>
        <label htmlFor="focus" className="sr-only">
          Optional focus
        </label>
        <input
          id="focus"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
          maxLength={500}
          placeholder="Optional focus, e.g. dates of the regulation announcements"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
        />
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map((a) => (
            <button
              key={a.kind}
              type="button"
              disabled={Boolean(running) || usable === 0}
              onClick={() => run(a.kind)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs transition-colors hover:border-primary/50 hover:bg-accent disabled:opacity-50"
            >
              {running === a.kind ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="size-3.5 text-cyan" aria-hidden="true" />}
              {a.label}
            </button>
          ))}
        </div>
        {usable === 0 && <p className="text-xs text-muted-foreground">Add sources before running an analysis.</p>}
        {running && (
          <p role="status" className="text-xs text-muted-foreground">
            Analyzing sources. This usually takes 10 to 30 seconds.
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </section>

      {ws.analyses.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No analyses yet. Choose an action above.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {ws.analyses.map((a) => (
            <AnalysisCard key={a.id} a={a} ws={ws} onOpenSource={onOpenSource} />
          ))}
        </ul>
      )}
    </div>
  )
}

function AnalysisCard({ a, ws, onOpenSource }: { a: AnalysisJSON; ws: WorkspaceJSON; onOpenSource: (id: string) => void }) {
  const r = a.result
  const titles = new Map(ws.sources.map((s) => [s.id, s.title]))
  const refs = (ids: string[]) =>
    ids.length > 0 && (
      <span className="mt-1 flex flex-wrap gap-1">
        {ids.map((id) =>
          titles.has(id) ? (
            <button
              key={id}
              type="button"
              onClick={() => onOpenSource(id)}
              className="max-w-56 truncate rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:border-primary/50 hover:text-foreground"
            >
              {titles.get(id)}
            </button>
          ) : null,
        )}
      </span>
    )

  return (
    <li className="overflow-hidden rounded-lg border border-border">
      <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-primary">{a.kind}</span>
        <time dateTime={a.createdAt} className="ml-auto text-[11px] text-muted-foreground">
          {new Date(a.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
        </time>
      </div>
      <div className="flex flex-col gap-5 p-4">
        <p className="text-sm font-medium">{r.headline}</p>
        {r.safetyNotice && (
          <p role="alert" className="flex items-start gap-2 rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {r.safetyNotice}
          </p>
        )}

        {r.verified.length > 0 && (
          <Block icon={CheckCircle2} title="Observable in source metadata" tone="text-success" note="Facts about the sources themselves, not about the truth of their claims.">
            {r.verified.map((v, i) => (
              <li key={i} className="text-sm">
                {v.statement}
                {refs(v.sourceIds)}
              </li>
            ))}
          </Block>
        )}

        {r.claims.length > 0 && (
          <Block icon={MessageSquareQuote} title="Claims made by sources" tone="text-chart-4" note="What sources assert. Treat as unverified.">
            {r.claims.map((c, i) => (
              <li key={i} className="text-sm">
                <span className={cn('mr-2 inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase', CLAIM_STATUS[c.status])}>{c.status}</span>
                {c.statement}
                {refs(c.sourceIds)}
              </li>
            ))}
          </Block>
        )}

        {r.interpretation.length > 0 && (
          <Block icon={Sparkles} title="AI interpretation" tone="text-cyan" note="Generated reasoning. May be wrong; check against the original sources.">
            {r.interpretation.map((t, i) => (
              <li key={i} className="text-sm italic text-muted-foreground">
                {t}
              </li>
            ))}
          </Block>
        )}

        {r.gaps.length > 0 && (
          <Block icon={SearchX} title="Gaps and missing information" tone="text-warning">
            {r.gaps.map((t, i) => (
              <li key={i} className="text-sm">
                {t}
              </li>
            ))}
          </Block>
        )}

        {r.questions.length > 0 && (
          <Block icon={HelpCircle} title="Suggested research questions" tone="text-primary">
            {r.questions.map((t, i) => (
              <li key={i} className="text-sm">
                {t}
              </li>
            ))}
          </Block>
        )}
      </div>
    </li>
  )
}

function Block({
  icon: Icon,
  title,
  tone,
  note,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  tone: string
  note?: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2 border-l-2 border-border pl-3">
      <h3 className={cn('flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em]', tone)}>
        <Icon className="size-3.5" />
        {title}
      </h3>
      {note && <p className="-mt-1 text-[11px] text-muted-foreground">{note}</p>}
      <ul className="flex list-disc flex-col gap-2 pl-4 marker:text-muted-foreground">{children}</ul>
    </section>
  )
}
