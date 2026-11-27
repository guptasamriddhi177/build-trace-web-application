'use client'

import { ArrowRight, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

const EXAMPLES = [
  'https://www.who.int/news',
  'PFAS drinking water regulations',
  'Who funds the open web standards bodies?',
  'Artificial intelligence safety rules',
]

export function HeroSearch({ signedIn }: { signedIn: boolean }) {
  const router = useRouter()
  const [value, setValue] = useState('')

  const go = (q: string) => {
    const target = `/new?q=${encodeURIComponent(q.trim())}`
    router.push(signedIn ? target : `/sign-up?next=${encodeURIComponent(target)}`)
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          go(value)
        }}
        className="glass flex items-center gap-2 rounded-lg border border-border p-1.5 shadow-[0_0_0_1px_color-mix(in_oklch,var(--primary)_10%,transparent),0_20px_60px_-20px_color-mix(in_oklch,var(--primary)_40%,transparent)] focus-within:border-primary/60"
      >
        <Search className="ml-2 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="hero-search" className="sr-only">
          URL, topic, article or research question
        </label>
        <input
          id="hero-search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a URL, topic, article or research question"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          autoComplete="off"
        />
        <button
          type="submit"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <span className="hidden sm:inline">Start Investigation</span>
          <span className="sm:hidden">Start</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </form>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-mono uppercase tracking-wider">Try</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setValue(ex)}
            className="rounded border border-border px-2 py-1 font-mono transition-colors hover:border-primary/50 hover:text-foreground"
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  )
}
