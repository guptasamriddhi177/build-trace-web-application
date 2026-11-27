import { AlertTriangle, ExternalLink, Info } from 'lucide-react'
import { PROVIDER_LABELS, type Provider } from '@/lib/sources'
import type { SourceJSON } from '@/lib/workspace-types'

const CLASS_TEXT: Record<string, string> = {
  primary: 'Primary: original document, record, dataset or first-hand publication.',
  secondary: 'Secondary: reports on, summarizes or interprets other sources.',
  unknown: 'Not classified. Review the source to decide.',
}

export function Credibility({ source }: { source: SourceJSON }) {
  const rows: [string, string | null][] = [
    ['Published', source.publishedAt],
    ['Author', source.author],
    ['Publisher', source.publisher],
    ['Retrieved via', PROVIDER_LABELS[source.provider as Provider] ?? source.provider],
  ]
  const warnings = [...source.warnings]
  if (!source.author && !source.safetyFlag && source.provider !== 'manual' && !warnings.some((w) => /author/i.test(w))) {
    warnings.push('No author attribution found')
  }
  if (!source.publishedAt && !source.safetyFlag && source.provider !== 'manual' && !warnings.some((w) => /date/i.test(w))) {
    warnings.push('No publication date found')
  }

  return (
    <section aria-labelledby="cred-title" className="flex flex-col gap-3">
      <h3 id="cred-title" className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        Source evaluation
      </h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className={v ? '' : 'italic text-muted-foreground'}>{v ?? 'Not available'}</dd>
          </div>
        ))}
        <dt className="text-muted-foreground">Classification</dt>
        <dd>
          <span className="font-mono uppercase tracking-wider">{source.classification}</span>
          <span className="mt-0.5 block text-muted-foreground">{CLASS_TEXT[source.classification] ?? CLASS_TEXT.unknown}</span>
        </dd>
      </dl>

      {warnings.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 rounded border border-warning/40 bg-warning/10 px-2 py-1.5 text-xs">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
              {w}
            </li>
          ))}
        </ul>
      )}

      <div>
        <p className="mb-1.5 text-xs text-muted-foreground">Supporting references ({source.references.length})</p>
        {source.references.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">No outbound references were detected.</p>
        ) : (
          <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {source.references.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-start gap-1.5 text-xs text-primary hover:underline">
                  <ExternalLink className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  <span className="line-clamp-1">{r.title || r.url}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        TRACE reports attribution metadata only. It does not score credibility or independently verify any source.
      </p>
    </section>
  )
}
