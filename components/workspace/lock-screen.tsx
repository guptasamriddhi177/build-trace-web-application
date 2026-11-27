'use client'

import { KeyRound, Loader2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { unlockInvestigation } from '@/app/actions/investigations'

export function LockScreen({ id, onUnlocked }: { id: string; onUnlocked: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  return (
    <main className="grid-bg flex min-h-dvh items-center justify-center px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setError(null)
          start(async () => {
            const res = await unlockInvestigation(id, code)
            if (res.ok) onUnlocked()
            else setError(res.error)
          })
        }}
        className="glass flex w-full max-w-sm flex-col gap-4 rounded-lg border border-border p-6"
      >
        <KeyRound className="size-6 text-warning" aria-hidden="true" />
        <div>
          <h1 className="text-lg font-semibold">Private investigation</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This workspace is protected with an access code. Its title, sources and notes stay hidden until you unlock it.
          </p>
        </div>
        <label htmlFor="code" className="sr-only">
          Access code
        </label>
        <input
          id="code"
          type="password"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          autoFocus
          autoComplete="current-password"
          placeholder="Access code"
          className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Unlock
        </button>
      </form>
    </main>
  )
}
