import { generateText, Output } from 'ai'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { analysis, type AnalysisResult } from '@/lib/db/schema'
import { loadWorkspace } from '@/lib/data'
import { getSession } from '@/lib/session'
import { screenText } from '@/lib/safety'

export const maxDuration = 60

const KINDS = {
  summary: 'Summarize what the collected sources say about the investigation subject.',
  compare: 'Compare the claims made across sources. Group agreeing and disagreeing statements.',
  contradictions: 'Identify contradictions or inconsistencies between sources (dates, numbers, attributions, framing).',
  gaps: 'Identify missing information, unattributed claims, and evidence that would be needed to confirm key statements.',
  relationships: 'Explain how the sources relate to each other, using the recorded connections and shared subjects.',
  report: 'Write a full investigation summary suitable for a research report.',
  questions: 'Suggest specific follow-up research questions and where to look (types of primary sources).',
} as const

const bodySchema = z.object({
  kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]]),
  focus: z.string().max(500).optional(),
})

const resultSchema = z.object({
  headline: z.string().describe('One-sentence overview of the analysis.'),
  verified: z
    .array(z.object({ statement: z.string(), sourceIds: z.array(z.string()) }))
    .describe(
      'ONLY facts directly observable in the source metadata provided (titles, publishers, dates, authors, provider). Not the truth of claims.',
    ),
  claims: z
    .array(
      z.object({
        statement: z.string(),
        sourceIds: z.array(z.string()),
        status: z.enum(['single-source', 'corroborated', 'contested', 'unattributed']),
      }),
    )
    .describe('Statements that sources make. These are claims, not established facts.'),
  interpretation: z.array(z.string()).describe('Your own AI-generated reasoning and interpretation, clearly hedged.'),
  gaps: z.array(z.string()).describe('Missing information or weaknesses in the evidence.'),
  questions: z.array(z.string()).describe('Suggested next research questions.'),
})

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await ctx.params
  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid analysis request' }, { status: 400 })

  const ws = await loadWorkspace(session.user.id, id)
  if (!ws) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!ws.unlocked) return NextResponse.json({ error: 'Investigation is locked' }, { status: 403 })

  if (parsed.data.focus) {
    const s = screenText(parsed.data.focus)
    if (s.blocked) return NextResponse.json({ error: `Safety warning: ${s.message}` }, { status: 400 })
  }

  const usable = ws.sources.filter((s) => !s.safetyFlag)
  if (usable.length === 0) {
    return NextResponse.json({ error: 'Add at least one source before running analysis.' }, { status: 400 })
  }

  const sourceBlock = usable
    .slice(0, 40)
    .map(
      (s) =>
        `[${s.id}] (${s.category}, ${s.classification}, via ${s.provider}) "${s.title}"\n  publisher: ${s.publisher ?? 'unknown'} | author: ${s.author ?? 'unknown'} | date: ${s.publishedAt ?? 'unknown'}\n  url: ${s.url ?? 'none'}\n  excerpt: ${s.snippet ?? 'none'}${s.saved ? '\n  (user marked as useful)' : ''}`,
    )
    .join('\n\n')
  const titleById = new Map(usable.map((s) => [s.id, s.title]))
  const connBlock = ws.connections
    .filter((c) => titleById.has(c.sourceId) && titleById.has(c.targetId))
    .map((c) => `"${titleById.get(c.sourceId)}" --${c.label ?? 'related'}--> "${titleById.get(c.targetId)}"`)
    .join('\n')
  const notesBlock = ws.notes
    .slice(0, 20)
    .map((n) => `- (${n.kind}) ${n.content}`)
    .join('\n')

  try {
    const { output } = await generateText({
      model: 'anthropic/claude-sonnet-4.6',
      system: `You are TRACE, a careful investigative research assistant.
Rules:
- You only see source metadata and short excerpts, not full documents. Say so when relevant.
- Never present unverified information as established fact. Statements from sources go in "claims".
- "verified" may only contain facts observable in the metadata itself (e.g. "Source X was published by Y on DATE").
- Your reasoning goes in "interpretation" and must be hedged.
- Do not invent sources, authors, dates, credibility scores, or claim independent verification.
- Reference sources only by the bracketed IDs provided.
- Refuse to provide instructions for weapons, self-harm, intrusion, or exposing private individuals. If the material requires that, omit it and add a gap noting content was withheld for safety.`,
      prompt: `Investigation: "${ws.investigation.title}"
Original query: ${ws.investigation.query}
Task: ${KINDS[parsed.data.kind]}${parsed.data.focus ? `\nUser focus: ${parsed.data.focus}` : ''}

SOURCES:
${sourceBlock}

CONNECTIONS:
${connBlock || 'none recorded'}

RESEARCHER NOTES:
${notesBlock || 'none'}`,
      output: Output.object({ schema: resultSchema }),
    })

    const validIds = new Set(usable.map((s) => s.id))
    const clean = (ids: string[]) => ids.filter((i) => validIds.has(i))
    const result: AnalysisResult = {
      ...output,
      verified: output.verified.map((v) => ({ ...v, sourceIds: clean(v.sourceIds) })),
      claims: output.claims.map((c) => ({ ...c, sourceIds: clean(c.sourceIds) })),
    }
    const combined = JSON.stringify(result)
    const safety = screenText(combined)
    const stored: AnalysisResult = safety.blocked
      ? {
          headline: 'Analysis withheld by safety screening',
          verified: [],
          claims: [],
          interpretation: [],
          gaps: [],
          questions: [],
          safetyNotice: safety.message,
        }
      : result

    const [row] = await db
      .insert(analysis)
      .values({ investigationId: id, userId: session.user.id, kind: parsed.data.kind, result: stored })
      .returning()
    return NextResponse.json(row)
  } catch (err) {
    console.error('[trace] analysis failed', err)
    return NextResponse.json({ error: 'The research assistant is unavailable right now. Try again shortly.' }, { status: 502 })
  }
}
