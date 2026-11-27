'use client'

import { AlertTriangle, Globe, HelpCircle, KeyRound, Loader2, Newspaper, Search } from 'lucide-react'
import { useState, useTransition } from 'react'
import { createInvestigation } from '@/app/actions/investigations'

const TYPES = [
  { icon: Globe, label: 'Website URL', example: 'https://www.epa.gov/pfas' },
  { icon: Newspaper, label: 'Public article', example: 'https://en.wikipedia.org/wiki/Misinformation' },
  { icon: Search, label: 'Topic', example: 'Microplastics in drinking water' },
  { icon: HelpCircle, label: 'Research question', example: 'Who regulates facial recognition in the EU?' },
]

export function NewInvestigationForm({ initial }: { initial?: string }) {
  const [input, setInput] = useState(initial ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [useCode, setUseCode] = useState(false)

  const field =
    'w-full rounded-md border border-input bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary'

  return (
    <form
      action={(fd) => {
        setError(null)
        startTransition(async () => {
          const res = await createInvestigation(fd)
          if (res && !res.ok) setError(res.error)
        })
      }}
      className="flex max-w-2xl flex-col gap-6"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">What do you want to investigate?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TYPES.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setInput(t.example)}
              className="flex flex-col items-start gap-2 rounded-md border border-border p-3 text-left text-xs transition-colors hover:border-primary/50 hover:bg-accent/40"
            >
              <t.icon className="size-4 text-cyan" aria-hidden="true" />
              <span className="font-medium text-foreground">{t.label}</span>
            </button>
          ))}
        </div>
        <label htmlFor="input" className="sr-only">
          URL, topic, article or research question
        </label>
        <textarea
          id="input"
          name="input"
          required
          minLength={2}
          maxLength={500}
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste a URL or describe what you want to investigate"
          className={`${field} py-2.5`}
        />
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="title" className="text-sm font-medium">
          Title <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input id="title" name="title" maxLength={160} className={`${field} h-10`} placeholder="Generated from the input if left blank" />
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-border p-4">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={useCode} onChange={(e) => setUseCode(e.target.checked)} className="mt-0.5 accent-[var(--primary)]" />
          <span>
            <span className="flex items-center gap-2 font-medium">
              <KeyRound className="size-4 text-warning" aria-hidden="true" />
              Protect with a private access code
            </span>
            <span className="mt-0.5 block text-muted-foreground">
              For sensitive work such as unpublished news or safety regulation research. The workspace stays hidden until the code is
              entered. TRACE stores only a hash and cannot recover a lost code.
            </span>
          </span>
        </label>
        {useCode && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="accessCode" className="text-sm font-medium">
              Access code
            </label>
            <input
              id="accessCode"
              name="accessCode"
              type="password"
              minLength={4}
              maxLength={64}
              required
              autoComplete="new-password"
              className={`${field} h-10`}
              placeholder="At least 4 characters"
            />
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {pending ? 'Collecting sources' : 'Start Investigation'}
        </button>
        {pending && <p className="text-sm text-muted-foreground">Retrieving and querying public indexes. This can take a few seconds.</p>}
      </div>
    </form>
  )
}
