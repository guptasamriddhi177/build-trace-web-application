'use client'

import { useEffect, useState } from 'react'
import { CATEGORY_META } from '@/components/workspace/category-meta'
import type { NodeCategory } from '@/lib/sources'

const NODES: { id: string; label: string; cat: NodeCategory; x: number; y: number }[] = [
  { id: 'q', label: 'Research question', cat: 'claim', x: 50, y: 50 },
  { id: 'a', label: 'federalregister.gov', cat: 'organization', x: 18, y: 22 },
  { id: 'b', label: 'News article', cat: 'article', x: 80, y: 20 },
  { id: 'c', label: 'Peer-reviewed study', cat: 'reference', x: 84, y: 74 },
  { id: 'd', label: 'Background topic', cat: 'topic', x: 16, y: 78 },
  { id: 'e', label: 'Agency website', cat: 'website', x: 50, y: 12 },
  { id: 'f', label: 'Disputed figure', cat: 'claim', x: 52, y: 88 },
]

const EDGES = [
  ['q', 'a'],
  ['q', 'b'],
  ['q', 'c'],
  ['q', 'd'],
  ['a', 'e'],
  ['b', 'e'],
  ['b', 'f'],
  ['c', 'f'],
  ['d', 'a'],
]

export function GraphPreview() {
  const [active, setActive] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setActive((a) => (a + 1) % EDGES.length), 1400)
    return () => clearInterval(t)
  }, [])
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]))

  return (
    <div className="glass relative overflow-hidden rounded-lg border border-border">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
          <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Trace graph · live</span>
        </div>
        <span className="font-mono text-xs text-muted-foreground">7 nodes · 9 links</span>
      </div>
      <div className="grid-bg relative aspect-[4/3] w-full">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
          {EDGES.map(([s, t], i) => (
            <line
              key={`${s}-${t}`}
              x1={byId[s].x}
              y1={byId[s].y}
              x2={byId[t].x}
              y2={byId[t].y}
              vectorEffect="non-scaling-stroke"
              strokeWidth={i === active ? 1.6 : 1}
              strokeDasharray={i === active ? '4 3' : undefined}
              className={i === active ? 'stroke-cyan transition-all duration-500' : 'stroke-primary/35 transition-all duration-500'}
            >
              {i === active && <animate attributeName="stroke-dashoffset" from="14" to="0" dur="0.8s" repeatCount="indefinite" />}
            </line>
          ))}
        </svg>
        {NODES.map((n) => {
          const meta = CATEGORY_META[n.cat]
          const Icon = meta.icon
          const highlighted = EDGES[active].includes(n.id)
          return (
            <div
              key={n.id}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-[11px] shadow-sm transition-all duration-500 ${
                highlighted ? 'border-cyan/70 shadow-[0_0_20px_-4px_var(--cyan)]' : 'border-border'
              }`}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
            >
              <Icon className="size-3" style={{ color: meta.color }} aria-hidden="true" />
              <span className="whitespace-nowrap">{n.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
