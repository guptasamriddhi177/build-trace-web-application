import { desc, eq } from 'drizzle-orm'
import { History } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ClearHistoryButton } from '@/components/clear-history-button'
import { EmptyState, PageHeader } from '@/components/page-header'
import { db } from '@/lib/db'
import { investigation, searchHistory } from '@/lib/db/schema'
import { requireUser } from '@/lib/session'
import { and } from 'drizzle-orm'

export const metadata: Metadata = { title: 'Search history' }

export default async function HistoryPage() {
  const user = await requireUser()
  const rows = await db
    .select({
      id: searchHistory.id,
      query: searchHistory.query,
      createdAt: searchHistory.createdAt,
      investigationId: searchHistory.investigationId,
      investigationTitle: investigation.title,
      locked: investigation.accessCodeHash,
    })
    .from(searchHistory)
    .leftJoin(investigation, and(eq(investigation.id, searchHistory.investigationId), eq(investigation.userId, user.id)))
    .where(eq(searchHistory.userId, user.id))
    .orderBy(desc(searchHistory.createdAt))
    .limit(200)

  return (
    <main>
      <PageHeader
        eyebrow="History"
        title="Search history"
        description="Every lead and follow-up search you ran."
        actions={rows.length > 0 ? <ClearHistoryButton /> : undefined}
      />
      <div className="px-4 py-6 md:px-8">
        {rows.length === 0 ? (
          <EmptyState icon={History} title="No searches yet" body="Searches from new investigations and the Source explorer appear here." />
        ) : (
          <ol className="divide-y divide-border rounded-lg border border-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="line-clamp-1 font-mono text-sm">{r.locked ? 'Private search (locked investigation)' : r.query}</p>
                  {r.investigationId && r.investigationTitle && (
                    <Link href={`/investigations/${r.investigationId}`} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">
                      {r.locked ? 'Private investigation' : r.investigationTitle}
                    </Link>
                  )}
                </div>
                <time dateTime={r.createdAt.toISOString()} className="shrink-0 text-xs text-muted-foreground">
                  {r.createdAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </li>
            ))}
          </ol>
        )}
      </div>
    </main>
  )
}
