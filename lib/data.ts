import { and, asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { analysis, connection, investigation, note, source } from '@/lib/db/schema'
import { isUnlocked } from '@/lib/access'

export async function loadWorkspace(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const [inv] = await db
    .select()
    .from(investigation)
    .where(and(eq(investigation.id, id), eq(investigation.userId, userId)))
    .limit(1)
  if (!inv) return null

  const unlocked = await isUnlocked(inv.id, inv.accessCodeHash, userId)
  const { accessCodeHash, ...publicInv } = inv
  const meta = { ...publicInv, locked: Boolean(accessCodeHash) }

  if (!unlocked) {
    return {
      investigation: { ...meta, query: '', description: null },
      unlocked: false as const,
      sources: [],
      connections: [],
      notes: [],
      analyses: [],
    }
  }

  const [sources, connections, notes, analyses] = await Promise.all([
    db
      .select()
      .from(source)
      .where(and(eq(source.investigationId, id), eq(source.userId, userId)))
      .orderBy(asc(source.createdAt)),
    db
      .select()
      .from(connection)
      .where(and(eq(connection.investigationId, id), eq(connection.userId, userId)))
      .orderBy(asc(connection.createdAt)),
    db
      .select()
      .from(note)
      .where(and(eq(note.investigationId, id), eq(note.userId, userId)))
      .orderBy(desc(note.createdAt)),
    db
      .select()
      .from(analysis)
      .where(and(eq(analysis.investigationId, id), eq(analysis.userId, userId)))
      .orderBy(desc(analysis.createdAt))
      .limit(20),
  ])

  return { investigation: meta, unlocked: true as const, sources, connections, notes, analyses }
}

export type WorkspaceData = NonNullable<Awaited<ReturnType<typeof loadWorkspace>>>
