import { NextResponse } from 'next/server'
import { loadWorkspace } from '@/lib/data'
import { getSession } from '@/lib/session'
import { PROVIDER_LABELS, type Provider } from '@/lib/sources'

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await ctx.params
  const ws = await loadWorkspace(session.user.id, id)
  if (!ws) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!ws.unlocked) return NextResponse.json({ error: 'Investigation is locked' }, { status: 403 })

  const format = new URL(req.url).searchParams.get('format') === 'json' ? 'json' : 'md'
  const inv = ws.investigation
  const visible = ws.sources.filter((s) => !s.safetyFlag)
  const withheld = ws.sources.length - visible.length
  const titleById = new Map(ws.sources.map((s) => [s.id, s.title]))
  const slug = inv.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50) || 'investigation'

  if (format === 'json') {
    return new NextResponse(JSON.stringify({ ...ws, sources: visible }, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="trace-${slug}.json"`,
      },
    })
  }

  const lines: string[] = []
  lines.push(`# TRACE Investigation Report: ${inv.title}`, '')
  lines.push(`- Query: ${inv.query}`)
  lines.push(`- Status: ${inv.status}`)
  lines.push(`- Created: ${new Date(inv.createdAt).toISOString().slice(0, 10)}`)
  lines.push(`- Exported: ${new Date().toISOString().slice(0, 10)}`)
  lines.push(`- Sources: ${visible.length}${withheld ? ` (${withheld} withheld by safety screening)` : ''}`)
  lines.push('', '> Source descriptions reflect what each source states. TRACE has not independently verified any claim.', '')

  const findings = ws.notes.filter((n) => n.important || n.kind === 'finding')
  if (findings.length) {
    lines.push('## Key findings', '')
    findings.forEach((n) => lines.push(`- ${n.content}`))
    lines.push('')
  }

  lines.push('## Sources', '')
  visible.forEach((s, i) => {
    lines.push(`### ${i + 1}. ${s.title}`)
    if (s.url) lines.push(`- URL: ${s.url}`)
    lines.push(`- Type: ${s.category} / ${s.classification} source`)
    lines.push(`- Publisher: ${s.publisher ?? 'Not identified'}`)
    lines.push(`- Author: ${s.author ?? 'Not identified'}`)
    lines.push(`- Published: ${s.publishedAt ?? 'Not found'}`)
    lines.push(`- Retrieved via: ${PROVIDER_LABELS[s.provider as Provider] ?? s.provider}`)
    if (s.warnings.length) lines.push(`- Attribution warnings: ${s.warnings.join('; ')}`)
    if (s.snippet) lines.push('', `> ${s.snippet}`)
    lines.push('')
  })

  if (ws.connections.length) {
    lines.push('## Evidence connections', '')
    ws.connections.forEach((c) =>
      lines.push(`- ${titleById.get(c.sourceId) ?? 'Unknown'} -> ${c.label ?? 'related to'} -> ${titleById.get(c.targetId) ?? 'Unknown'}`),
    )
    lines.push('')
  }

  const otherNotes = ws.notes.filter((n) => !(n.important || n.kind === 'finding'))
  if (otherNotes.length) {
    lines.push('## Notes and observations', '')
    otherNotes.forEach((n) => lines.push(`- [${n.kind}] ${n.content}`))
    lines.push('')
  }

  const latest = ws.analyses[0]
  if (latest) {
    const r = latest.result
    lines.push(`## Latest AI analysis (${latest.kind})`, '', `_${r.headline}_`, '')
    if (r.verified.length) {
      lines.push('**Verified from source metadata**', '')
      r.verified.forEach((v) => lines.push(`- ${v.statement}`))
      lines.push('')
    }
    if (r.claims.length) {
      lines.push('**Source claims (not independently verified)**', '')
      r.claims.forEach((c) => lines.push(`- [${c.status}] ${c.statement}`))
      lines.push('')
    }
    if (r.interpretation.length) {
      lines.push('**AI interpretation**', '')
      r.interpretation.forEach((t) => lines.push(`- ${t}`))
      lines.push('')
    }
    if (r.gaps.length) {
      lines.push('**Gaps**', '')
      r.gaps.forEach((t) => lines.push(`- ${t}`))
      lines.push('')
    }
  }

  return new NextResponse(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="trace-${slug}.md"`,
    },
  })
}
