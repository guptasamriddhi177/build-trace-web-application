import { and, desc, eq, isNull } from 'drizzle-orm'
import { Bookmark, ExternalLink } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState, PageHeader } from '@/components/page-header'
import { db } from '@/lib/db'
import { investigation, source } from '@/lib/db/schema'
import { requireUser } from '@/lib/session'

export const metadata: Metadata = { title: 'Bookmarks' }

export default async function BookmarksPage() {
  const user = await requireUser()
  const rows = await db
    .select({
      id: source.id,
      title: source.title,
      url: source.url,
      category: source.category,
      publisher: source.publisher,
      investigationId: source.investigationId,
      investigationTitle: investigation.title,
    })
    .from(source)
    .innerJoin(investigation, eq(investigation.id, source.investigationId))
    .where(
      and(
        eq(source.userId, user.id),
        eq(investigation.userId, user.id),
        eq(source.saved, true),
        isNull(source.safetyFlag),
        isNull(investigation.accessCodeHash),
      ),
    )
    .orderBy(desc(source.createdAt))
    .limit(200)

  return (
    <main>
      <PageHeader
        eyebrow="Bookmarks"
        title="Saved sources"
        description="Sources you marked as useful. Sources inside access-code protected investigations are not listed here."
      />
      <div className="px-4 py-6 md:px-8">
        {rows.length === 0 ? (
          <EmptyState icon={Bookmark} title="No bookmarks" body="Save a source from the Source explorer or the graph inspector to see it here." />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="line-clamp-1 text-sm font-medium">{r.title}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono uppercase tracking-wider">{r.category}</span>
                    {r.publisher && ` · ${r.publisher}`} · in{' '}
                    <Link href={`/investigations/${r.investigationId}`} className="underline underline-offset-2 hover:text-foreground">
                      {r.investigationTitle}
                    </Link>
                  </p>
                </div>
                {r.url && (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex shrink-0 items-center gap-1.5 text-xs text-primary hover:underline"
                  >
                    Open original
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
