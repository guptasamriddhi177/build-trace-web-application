import { and, count, desc, eq, sql } from 'drizzle-orm'
import { FolderSearch, Lock, Pin, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState, PageHeader } from '@/components/page-header'
import { db } from '@/lib/db'
import { investigation, note, source } from '@/lib/db/schema'
import { requireUser } from '@/lib/session'

export const metadata: Metadata = { title: 'Investigations' }

const STATUS_STYLES: Record<string, string> = {
  active: 'text-cyan border-cyan/40',
  paused: 'text-warning border-warning/40',
  concluded: 'text-success border-success/40',
  archived: 'text-muted-foreground border-border',
}

export default async function DashboardPage() {
  const user = await requireUser()
  const rows = await db
    .select({
      id: investigation.id,
      title: investigation.title,
      inputType: investigation.inputType,
      status: investigation.status,
      pinned: investigation.pinned,
      locked: sql<boolean>`${investigation.accessCodeHash} is not null`,
      createdAt: investigation.createdAt,
      updatedAt: investigation.updatedAt,
    })
    .from(investigation)
    .where(eq(investigation.userId, user.id))
    .orderBy(desc(investigation.pinned), desc(investigation.updatedAt))

  const [sourceCounts, findingCounts] = await Promise.all([
    db.select({ id: source.investigationId, n: count() }).from(source).where(eq(source.userId, user.id)).groupBy(source.investigationId),
    db
      .select({ id: note.investigationId, n: count() })
      .from(note)
      .where(and(eq(note.userId, user.id), eq(note.important, true)))
      .groupBy(note.investigationId),
  ])
  const sourcesBy = new Map(sourceCounts.map((r) => [r.id, r.n]))
  const findingsBy = new Map(findingCounts.map((r) => [r.id, r.n]))
  const totalSources = sourceCounts.reduce((a, r) => a + r.n, 0)
  const totalFindings = findingCounts.reduce((a, r) => a + r.n, 0)

  const newButton = (
    <Link
      href="/new"
      className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
    >
      <Plus className="size-4" aria-hidden="true" />
      New investigation
    </Link>
  )

  return (
    <main>
      <PageHeader eyebrow="Workspace" title="Investigations" description={`Signed in as ${user.email}`} actions={newButton} />
      <div className="flex flex-col gap-8 px-4 py-6 md:px-8">
        <dl className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border">
          {[
            ['Investigations', rows.length],
            ['Sources collected', totalSources],
            ['Key findings', totalFindings],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 p-4">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-mono text-2xl">{value}</dd>
            </div>
          ))}
        </dl>

        {rows.length === 0 ? (
          <EmptyState
            icon={FolderSearch}
            title="No investigations yet"
            body="Start with a URL, an article, a topic or a research question. TRACE will collect sources and open a workspace."
            action={newButton}
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Investigation
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
                    Status
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right font-medium md:table-cell">
                    Sources
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right font-medium md:table-cell">
                    Findings
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right font-medium lg:table-cell">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <Link href={`/investigations/${r.id}`} className="flex items-center gap-2 font-medium hover:text-primary">
                        {r.pinned && <Pin className="size-3.5 shrink-0 text-primary" aria-label="Saved" />}
                        {r.locked && <Lock className="size-3.5 shrink-0 text-warning" aria-label="Locked with access code" />}
                        <span className="line-clamp-1">{r.locked ? 'Private investigation' : r.title}</span>
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{r.inputType}</p>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${STATUS_STYLES[r.status] ?? ''}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-right font-mono md:table-cell">{sourcesBy.get(r.id) ?? 0}</td>
                    <td className="hidden px-4 py-3 text-right font-mono md:table-cell">{findingsBy.get(r.id) ?? 0}</td>
                    <td className="hidden px-4 py-3 text-right text-muted-foreground lg:table-cell">
                      {r.createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  )
}
