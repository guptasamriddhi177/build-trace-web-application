'use server'

import bcrypt from 'bcryptjs'
import { and, eq, inArray, or } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { db } from '@/lib/db'
import { analysis, connection, investigation, note, searchHistory, source } from '@/lib/db/schema'
import { grantUnlock, isUnlocked, revokeUnlock } from '@/lib/access'
import { getUserId } from '@/lib/session'
import { screenText } from '@/lib/safety'
import {
  NODE_CATEGORIES,
  detectInputType,
  retrieveUrl,
  searchAllProviders,
  toSearchTerms,
  type RetrievedSource,
} from '@/lib/sources'

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string }

const idSchema = z.string().uuid()

async function ownedInvestigation(userId: string, id: string, requireUnlocked = true) {
  const parsed = idSchema.safeParse(id)
  if (!parsed.success) throw new Error('Investigation not found')
  const [inv] = await db
    .select()
    .from(investigation)
    .where(and(eq(investigation.id, parsed.data), eq(investigation.userId, userId)))
    .limit(1)
  if (!inv) throw new Error('Investigation not found')
  if (requireUnlocked && !(await isUnlocked(inv.id, inv.accessCodeHash, userId))) {
    throw new Error('This investigation is locked. Enter its access code first.')
  }
  return inv
}

async function touch(id: string, userId: string) {
  await db
    .update(investigation)
    .set({ updatedAt: new Date() })
    .where(and(eq(investigation.id, id), eq(investigation.userId, userId)))
}

function layoutPosition(index: number, total: number) {
  const ring = Math.floor(index / 8)
  const perRing = Math.min(8, total - ring * 8) || 8
  const angle = ((index % 8) / perRing) * Math.PI * 2 + ring * 0.4
  const radius = 280 + ring * 200
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
}

async function insertSources(
  userId: string,
  investigationId: string,
  items: RetrievedSource[],
  startIndex: number,
  anchorId?: string,
) {
  if (items.length === 0) return []
  const total = startIndex + items.length
  const rows = await db
    .insert(source)
    .values(
      items.map((s, i) => ({
        ...s,
        investigationId,
        userId,
        ...layoutPosition(startIndex + i, total),
      })),
    )
    .returning({ id: source.id, safetyFlag: source.safetyFlag })
  if (anchorId) {
    const links = rows.filter((r) => r.id !== anchorId && !r.safetyFlag)
    if (links.length > 0) {
      await db.insert(connection).values(
        links.map((r) => ({
          investigationId,
          userId,
          sourceId: anchorId,
          targetId: r.id,
          label: 'discovered from',
        })),
      )
    }
  }
  return rows
}

const createSchema = z.object({
  input: z.string().trim().min(2, 'Enter a URL, topic, article or question').max(500),
  title: z.string().trim().max(160).optional(),
  accessCode: z.string().trim().max(64).optional(),
})

export async function createInvestigation(formData: FormData): Promise<ActionResult> {
  let userId: string
  try {
    userId = await getUserId()
  } catch {
    return { ok: false, error: 'Please sign in to start an investigation.' }
  }
  const parsed = createSchema.safeParse({
    input: formData.get('input'),
    title: formData.get('title') || undefined,
    accessCode: formData.get('accessCode') || undefined,
  })
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const { input, title, accessCode } = parsed.data

  const safety = screenText(input)
  if (safety.blocked) return { ok: false, error: `Safety warning: ${safety.message}` }
  if (accessCode && accessCode.length < 4) return { ok: false, error: 'Access codes need at least 4 characters.' }

  const inputType = detectInputType(input)
  let id: string
  try {
    let seed: RetrievedSource | null = null
    let terms = toSearchTerms(input) || input
    if (inputType === 'url') {
      seed = await retrieveUrl(input)
      if (seed.safetyFlag) {
        return { ok: false, error: `Safety warning: ${seed.warnings[0]}` }
      }
      terms = toSearchTerms(seed.title) || seed.title
    }

    const accessCodeHash = accessCode ? await bcrypt.hash(accessCode, 10) : null
    const [inv] = await db
      .insert(investigation)
      .values({
        userId,
        title: title || (seed ? seed.title.slice(0, 160) : input.slice(0, 160)),
        query: input,
        inputType: inputType === 'url' ? (seed?.category === 'article' ? 'article' : 'url') : inputType,
        status: 'active',
        accessCodeHash,
      })
      .returning({ id: investigation.id })
    id = inv.id

    const [anchor] = await db
      .insert(source)
      .values(
        seed
          ? { ...seed, investigationId: id, userId, saved: true, x: 0, y: 0 }
          : {
              investigationId: id,
              userId,
              title: input.slice(0, 300),
              category: inputType === 'question' ? 'claim' : 'topic',
              provider: 'manual',
              snippet: inputType === 'question' ? 'Research question under investigation.' : 'Investigation subject.',
              classification: 'unknown',
              x: 0,
              y: 0,
            },
      )
      .returning({ id: source.id })

    const { results } = await searchAllProviders(terms)
    await insertSources(userId, id, results.slice(0, 16), 0, anchor.id)
    await db.insert(searchHistory).values({ userId, query: input, investigationId: id })
    if (accessCodeHash) await grantUnlock(id, accessCodeHash, userId)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not start the investigation.' }
  }
  revalidatePath('/dashboard')
  redirect(`/investigations/${id}`)
}

export async function searchMoreSources(investigationId: string, query: string): Promise<ActionResult<{ added: number; failed: string[] }>> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const q = z.string().trim().min(2).max(300).parse(query)
    const safety = screenText(q)
    if (safety.blocked) return { ok: false, error: `Safety warning: ${safety.message}` }

    const existing = await db
      .select({ url: source.url })
      .from(source)
      .where(and(eq(source.investigationId, investigationId), eq(source.userId, userId)))
    const known = new Set(existing.map((e) => e.url).filter(Boolean))

    let results: RetrievedSource[]
    let failed: string[] = []
    if (detectInputType(q) === 'url') {
      results = [await retrieveUrl(q)]
    } else {
      const r = await searchAllProviders(toSearchTerms(q) || q)
      results = r.results
      failed = r.failed
    }
    const fresh = results.filter((r) => !r.url || !known.has(r.url)).slice(0, 12)
    await insertSources(userId, investigationId, fresh, existing.length)
    await db.insert(searchHistory).values({ userId, query: q, investigationId })
    await touch(investigationId, userId)
    return { ok: true, data: { added: fresh.length, failed } }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Search failed' }
  }
}

const nodeSchema = z.object({
  title: z.string().trim().min(1).max(300),
  url: z.string().trim().url().max(2000).optional().or(z.literal('')),
  category: z.enum(NODE_CATEGORIES as [string, ...string[]]),
  snippet: z.string().trim().max(2000).optional(),
})

export async function addNode(investigationId: string, input: z.infer<typeof nodeSchema>): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const data = nodeSchema.parse(input)
    const safety = screenText(`${data.title} ${data.snippet ?? ''}`)
    if (safety.blocked) return { ok: false, error: `Safety warning: ${safety.message}` }

    let retrieved: RetrievedSource | null = null
    if (data.url) {
      try {
        retrieved = await retrieveUrl(data.url)
      } catch {
        retrieved = null
      }
    }
    const count = await db
      .select({ id: source.id })
      .from(source)
      .where(and(eq(source.investigationId, investigationId), eq(source.userId, userId)))
    const pos = layoutPosition(count.length, count.length + 1)
    await db.insert(source).values({
      investigationId,
      userId,
      ...(retrieved ?? {}),
      title: data.title,
      url: data.url || null,
      category: data.category,
      snippet: data.snippet || retrieved?.snippet || null,
      provider: retrieved ? 'url' : 'manual',
      classification: retrieved?.classification ?? 'unknown',
      warnings: retrieved?.warnings ?? (data.url ? ['Source could not be retrieved for metadata'] : []),
      ...pos,
    })
    await touch(investigationId, userId)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not add node' }
  }
}

export async function updateSource(
  investigationId: string,
  sourceId: string,
  patch: { saved?: boolean; category?: string; classification?: string; x?: number; y?: number },
): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const data = z
      .object({
        saved: z.boolean().optional(),
        category: z.enum(NODE_CATEGORIES as [string, ...string[]]).optional(),
        classification: z.enum(['primary', 'secondary', 'unknown']).optional(),
        x: z.number().finite().optional(),
        y: z.number().finite().optional(),
      })
      .parse(patch)
    await db
      .update(source)
      .set(data)
      .where(and(eq(source.id, idSchema.parse(sourceId)), eq(source.investigationId, investigationId), eq(source.userId, userId)))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Update failed' }
  }
}

export async function deleteSource(investigationId: string, sourceId: string): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const sid = idSchema.parse(sourceId)
    await db
      .delete(connection)
      .where(
        and(
          eq(connection.investigationId, investigationId),
          eq(connection.userId, userId),
          or(eq(connection.sourceId, sid), eq(connection.targetId, sid)),
        ),
      )
    await db.delete(source).where(and(eq(source.id, sid), eq(source.userId, userId)))
    await touch(investigationId, userId)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Delete failed' }
  }
}

export async function createConnection(
  investigationId: string,
  sourceId: string,
  targetId: string,
  label?: string,
): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const a = idSchema.parse(sourceId)
    const b = idSchema.parse(targetId)
    if (a === b) return { ok: false, error: 'A source cannot connect to itself.' }
    const owned = await db
      .select({ id: source.id })
      .from(source)
      .where(and(inArray(source.id, [a, b]), eq(source.userId, userId), eq(source.investigationId, investigationId)))
    if (owned.length !== 2) return { ok: false, error: 'Sources not found' }
    await db.insert(connection).values({
      investigationId,
      userId,
      sourceId: a,
      targetId: b,
      label: label?.trim().slice(0, 80) || 'related to',
    })
    await touch(investigationId, userId)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not connect' }
  }
}

export async function deleteConnection(investigationId: string, connectionId: string): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    await db
      .delete(connection)
      .where(and(eq(connection.id, idSchema.parse(connectionId)), eq(connection.userId, userId)))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not remove connection' }
  }
}

const noteSchema = z.object({
  content: z.string().trim().min(1, 'Note cannot be empty').max(5000),
  kind: z.enum(['note', 'observation', 'finding', 'evidence']),
  sourceId: z.string().uuid().optional().nullable(),
})

export async function addNote(investigationId: string, input: z.infer<typeof noteSchema>): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const data = noteSchema.parse(input)
    await db.insert(note).values({ ...data, investigationId, userId, important: data.kind === 'finding' })
    await touch(investigationId, userId)
    return { ok: true }
  } catch (err) {
    if (err instanceof z.ZodError) return { ok: false, error: err.issues[0].message }
    return { ok: false, error: err instanceof Error ? err.message : 'Could not save note' }
  }
}

export async function updateNote(
  investigationId: string,
  noteId: string,
  patch: { important?: boolean; kind?: string; content?: string },
): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const data = z
      .object({
        important: z.boolean().optional(),
        kind: z.enum(['note', 'observation', 'finding', 'evidence']).optional(),
        content: z.string().trim().min(1).max(5000).optional(),
      })
      .parse(patch)
    await db
      .update(note)
      .set(data)
      .where(and(eq(note.id, idSchema.parse(noteId)), eq(note.userId, userId), eq(note.investigationId, investigationId)))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not update note' }
  }
}

export async function deleteNote(investigationId: string, noteId: string): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    await db.delete(note).where(and(eq(note.id, idSchema.parse(noteId)), eq(note.userId, userId)))
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not delete note' }
  }
}

export async function updateInvestigation(
  investigationId: string,
  patch: { title?: string; status?: string; description?: string; pinned?: boolean },
): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId, patch.pinned === undefined || Object.keys(patch).length > 1)
    const data = z
      .object({
        title: z.string().trim().min(1).max(160).optional(),
        status: z.enum(['active', 'paused', 'concluded', 'archived']).optional(),
        description: z.string().trim().max(2000).optional(),
        pinned: z.boolean().optional(),
      })
      .parse(patch)
    await db
      .update(investigation)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(investigation.id, investigationId), eq(investigation.userId, userId)))
    revalidatePath('/dashboard')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not update' }
  }
}

export async function deleteInvestigation(investigationId: string): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    const scope = (t: typeof source | typeof connection | typeof note | typeof analysis) =>
      and(eq(t.investigationId, investigationId), eq(t.userId, userId))
    await db.delete(connection).where(scope(connection))
    await db.delete(source).where(scope(source))
    await db.delete(note).where(scope(note))
    await db.delete(analysis).where(scope(analysis))
    await db.delete(investigation).where(and(eq(investigation.id, investigationId), eq(investigation.userId, userId)))
    await revokeUnlock(investigationId)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not delete' }
  }
  revalidatePath('/dashboard')
  redirect('/dashboard')
}

export async function unlockInvestigation(investigationId: string, code: string): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    const inv = await ownedInvestigation(userId, investigationId, false)
    if (!inv.accessCodeHash) return { ok: true }
    const valid = await bcrypt.compare(code.slice(0, 64), inv.accessCodeHash)
    if (!valid) return { ok: false, error: 'Incorrect access code.' }
    await grantUnlock(inv.id, inv.accessCodeHash, userId)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not unlock' }
  }
}

export async function setAccessCode(investigationId: string, code: string | null): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await ownedInvestigation(userId, investigationId)
    if (code !== null && (code.trim().length < 4 || code.length > 64)) {
      return { ok: false, error: 'Access codes need 4 to 64 characters.' }
    }
    const hash = code ? await bcrypt.hash(code.trim(), 10) : null
    await db
      .update(investigation)
      .set({ accessCodeHash: hash, updatedAt: new Date() })
      .where(and(eq(investigation.id, investigationId), eq(investigation.userId, userId)))
    if (hash) await grantUnlock(investigationId, hash, userId)
    else await revokeUnlock(investigationId)
    revalidatePath('/dashboard')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not update access code' }
  }
}

export async function lockNow(investigationId: string): Promise<ActionResult> {
  try {
    await getUserId()
    idSchema.parse(investigationId)
    await revokeUnlock(investigationId)
    return { ok: true }
  } catch {
    return { ok: false, error: 'Could not lock' }
  }
}

export async function clearSearchHistory(): Promise<ActionResult> {
  try {
    const userId = await getUserId()
    await db.delete(searchHistory).where(eq(searchHistory.userId, userId))
    revalidatePath('/history')
    return { ok: true }
  } catch {
    return { ok: false, error: 'Could not clear history' }
  }
}
