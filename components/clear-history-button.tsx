'use client'

import { Trash2 } from 'lucide-react'
import { useTransition } from 'react'
import { clearSearchHistory } from '@/app/actions/investigations'

export function ClearHistoryButton() {
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm('Clear all search history?')) start(async () => void (await clearSearchHistory()))
      }}
      className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive disabled:opacity-60"
    >
      <Trash2 className="size-4" aria-hidden="true" />
      {pending ? 'Clearing' : 'Clear history'}
    </button>
  )
}
