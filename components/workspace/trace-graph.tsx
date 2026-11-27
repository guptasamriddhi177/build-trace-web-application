'use client'

import '@xyflow/react/dist/style.css'
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import { Bookmark, Loader2, Plus, ShieldAlert } from 'lucide-react'
import { useTheme } from 'next-themes'
import { memo, useEffect, useMemo, useState, useTransition } from 'react'
import type { KeyedMutator } from 'swr'
import { createConnection, deleteConnection, updateSource } from '@/app/actions/investigations'
import { AddNodeForm } from '@/components/workspace/add-node-form'
import { CATEGORY_META, categoryMeta } from '@/components/workspace/category-meta'
import { NODE_CATEGORIES, type NodeCategory } from '@/lib/sources'
import { cn } from '@/lib/utils'
import { LINK_LABELS, type SourceJSON, type WorkspaceJSON } from '@/lib/workspace-types'

type TraceNodeData = { source: SourceJSON; degree: number }
type TraceNode = Node<TraceNodeData, 'trace'>

const TraceNodeView = memo(function TraceNodeView({ data, selected }: NodeProps<TraceNode>) {
  const s = data.source
  const meta = categoryMeta(s.category)
  const Icon = s.safetyFlag ? ShieldAlert : meta.icon
  return (
    <div
      className={cn(
        'w-56 rounded-md border bg-card text-card-foreground shadow-sm transition-shadow',
        selected ? 'border-primary shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_25%,transparent)]' : 'border-border',
        s.safetyFlag && 'border-destructive/60',
      )}
    >
      <Handle type="target" position={Position.Left} className="!size-2.5 !border-border !bg-muted" />
      <div className="flex items-center gap-1.5 border-b border-border px-2.5 py-1.5">
        <Icon className="size-3.5 shrink-0" style={{ color: s.safetyFlag ? 'var(--destructive)' : meta.color }} aria-hidden="true" />
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {s.safetyFlag ? 'Withheld' : meta.label}
        </span>
        <span className="ml-auto flex items-center gap-1">
          {s.saved && <Bookmark className="size-3 fill-primary text-primary" aria-label="Saved" />}
          {data.degree > 0 && <span className="font-mono text-[10px] text-muted-foreground">{data.degree}</span>}
        </span>
      </div>
      <p className="line-clamp-2 px-2.5 py-2 text-xs leading-snug">{s.title}</p>
      {s.publisher && !s.safetyFlag && <p className="truncate px-2.5 pb-2 text-[10px] text-muted-foreground">{s.publisher}</p>}
      <Handle type="source" position={Position.Right} className="!size-2.5 !border-border !bg-primary" />
    </div>
  )
})

const nodeTypes = { trace: TraceNodeView }

function edgeColor(label: string | null) {
  if (label === 'contradicts') return 'var(--destructive)'
  if (label === 'supports') return 'var(--success)'
  if (label === 'discovered from') return 'color-mix(in oklch, var(--muted-foreground) 45%, transparent)'
  return 'var(--primary)'
}

export function TraceGraph({
  ws,
  selectedId,
  onSelect,
  focusId,
  onChange,
  mutate,
}: {
  ws: WorkspaceJSON
  selectedId: string | null
  onSelect: (id: string | null) => void
  focusId: { id: string; n: number } | null
  onChange: () => void
  mutate: KeyedMutator<WorkspaceJSON>
}) {
  const { resolvedTheme } = useTheme()
  const flow = useReactFlow()
  const [hidden, setHidden] = useState<Set<NodeCategory>>(new Set())
  const [linkLabel, setLinkLabel] = useState<string>('related to')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const degree = useMemo(() => {
    const d = new Map<string, number>()
    for (const c of ws.connections) {
      d.set(c.sourceId, (d.get(c.sourceId) ?? 0) + 1)
      d.set(c.targetId, (d.get(c.targetId) ?? 0) + 1)
    }
    return d
  }, [ws.connections])

  const [nodes, setNodes, onNodesChange] = useNodesState<TraceNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  useEffect(() => {
    setNodes((prev) => {
      const prevById = new Map(prev.map((n) => [n.id, n]))
      return ws.sources.map((s) => {
        const existing = prevById.get(s.id)
        return {
          id: s.id,
          type: 'trace' as const,
          position: existing?.position ?? { x: s.x, y: s.y },
          data: { source: s, degree: degree.get(s.id) ?? 0 },
          hidden: hidden.has(s.category as NodeCategory),
          selected: s.id === selectedId,
        }
      })
    })
  }, [ws.sources, degree, hidden, selectedId, setNodes])

  useEffect(() => {
    setEdges(
      ws.connections.map((c) => {
        const color = edgeColor(c.label)
        return {
          id: c.id,
          source: c.sourceId,
          target: c.targetId,
          label: c.label === 'discovered from' ? undefined : (c.label ?? undefined),
          animated: c.sourceId === selectedId || c.targetId === selectedId,
          style: { stroke: color, strokeWidth: c.label === 'discovered from' ? 1 : 1.5 },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
          labelStyle: { fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' },
          labelBgStyle: { fill: 'var(--background)' },
        }
      }),
    )
  }, [ws.connections, selectedId, setEdges])

  useEffect(() => {
    if (!focusId) return
    const node = flow.getNode(focusId.id)
    if (node) flow.setCenter(node.position.x + 112, node.position.y + 40, { zoom: 1.1, duration: 500 })
  }, [focusId, flow])

  const onConnect = (c: Connection) => {
    if (!c.source || !c.target) return
    setError(null)
    start(async () => {
      const res = await createConnection(ws.investigation.id, c.source!, c.target!, linkLabel)
      if (!res.ok) setError(res.error)
      onChange()
    })
  }

  const onNodeDragStop = (_: unknown, node: TraceNode) => {
    const { x, y } = node.position
    mutate(
      (cur) => cur && { ...cur, sources: cur.sources.map((s) => (s.id === node.id ? { ...s, x, y } : s)) },
      { revalidate: false },
    )
    void updateSource(ws.investigation.id, node.id, { x, y })
  }

  const onEdgesDelete = (deleted: Edge[]) => {
    start(async () => {
      for (const e of deleted) await deleteConnection(ws.investigation.id, e.id)
      onChange()
    })
  }

  const toggle = (cat: NodeCategory) =>
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat)
      else next.add(cat)
      return next
    })

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of ws.sources) m.set(s.category, (m.get(s.category) ?? 0) + 1)
    return m
  }, [ws.sources])

  return (
    <div className="relative flex min-h-[60dvh] flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2">
        <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Filter</span>
        {NODE_CATEGORIES.map((cat) => {
          const meta = CATEGORY_META[cat]
          const off = hidden.has(cat)
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={!off}
              onClick={() => toggle(cat)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs transition-colors',
                off ? 'border-border text-muted-foreground opacity-50' : 'border-border bg-card text-foreground',
              )}
            >
              <meta.icon className="size-3" style={{ color: meta.color }} aria-hidden="true" />
              {meta.label}
              <span className="font-mono text-[10px] text-muted-foreground">{counts.get(cat) ?? 0}</span>
            </button>
          )
        })}
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="link-label" className="text-xs text-muted-foreground">
            New links
          </label>
          <select
            id="link-label"
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
            className="h-7 rounded border border-border bg-background px-1.5 text-xs outline-none focus:border-primary"
          >
            {LINK_LABELS.filter((l) => l !== 'discovered from').map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setAdding((a) => !a)}
            aria-expanded={adding}
            className="inline-flex h-7 items-center gap-1 rounded bg-primary px-2 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add node
          </button>
        </div>
      </div>

      {adding && (
        <div className="border-b border-border bg-muted/30 p-3">
          <AddNodeForm
            investigationId={ws.investigation.id}
            onDone={() => {
              setAdding(false)
              onChange()
            }}
          />
        </div>
      )}

      <div className="relative min-h-[50dvh] flex-1">
        <ReactFlow<TraceNode, Edge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeDragStop={onNodeDragStop}
          onEdgesDelete={onEdgesDelete}
          onNodeClick={(_, n) => onSelect(n.id)}
          onPaneClick={() => onSelect(null)}
          colorMode={resolvedTheme === 'light' ? 'light' : 'dark'}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.15}
          maxZoom={2.5}
          deleteKeyCode={['Backspace', 'Delete']}
          proOptions={{ hideAttribution: true }}
          className="!bg-background"
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--border)" />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            className="!hidden !bg-card md:!block"
            nodeColor={(n) => categoryMeta((n.data as TraceNodeData).source.category).color}
            maskColor="color-mix(in oklch, var(--background) 70%, transparent)"
          />
          <Panel position="top-left" className="pointer-events-none">
            <p className="rounded bg-background/80 px-2 py-1 font-mono text-[10px] text-muted-foreground backdrop-blur">
              Drag from a node edge to connect · Select a link and press Delete to remove
            </p>
          </Panel>
          {(pending || error) && (
            <Panel position="bottom-center">
              <p
                role={error ? 'alert' : 'status'}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs',
                  error ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-border bg-card',
                )}
              >
                {pending && <Loader2 className="size-3 animate-spin" aria-hidden="true" />}
                {error ?? 'Saving'}
              </p>
            </Panel>
          )}
        </ReactFlow>
        {ws.sources.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="text-sm text-muted-foreground">No nodes yet. Add a node or search for more sources.</p>
          </div>
        )}
      </div>
    </div>
  )
}
