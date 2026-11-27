'use client'

import { ReactFlowProvider } from '@xyflow/react'
import { BrainCircuit, GitBranch, List, NotebookPen } from 'lucide-react'
import { useState } from 'react'
import useSWR from 'swr'
import { AnalysisPanel } from '@/components/workspace/analysis-panel'
import { LockScreen } from '@/components/workspace/lock-screen'
import { NodeInspector } from '@/components/workspace/node-inspector'
import { NotesPanel } from '@/components/workspace/notes-panel'
import { SourceExplorer } from '@/components/workspace/source-explorer'
import { TraceGraph } from '@/components/workspace/trace-graph'
import { WorkspaceHeader } from '@/components/workspace/workspace-header'
import { cn } from '@/lib/utils'
import type { WorkspaceJSON } from '@/lib/workspace-types'

const fetcher = async (url: string) => {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error('Could not load the investigation')
  return res.json()
}

const TABS = [
  { id: 'graph', label: 'Trace graph', icon: GitBranch },
  { id: 'sources', label: 'Sources', icon: List },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'assistant', label: 'Assistant', icon: BrainCircuit },
] as const

type Tab = (typeof TABS)[number]['id']

export function Workspace({ id, initial }: { id: string; initial: WorkspaceJSON }) {
  const { data, mutate, error } = useSWR<WorkspaceJSON>(`/api/investigations/${id}`, fetcher, {
    fallbackData: initial,
    revalidateOnFocus: false,
  })
  const [tab, setTab] = useState<Tab>('graph')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<{ id: string; n: number } | null>(null)

  const ws = data ?? initial
  const refresh = () => mutate()

  if (!ws.unlocked) {
    return <LockScreen id={id} onUnlocked={refresh} />
  }

  const selected = ws.sources.find((s) => s.id === selectedId) ?? null
  const focus = (sourceId: string) => {
    setSelectedId(sourceId)
    setFocusId((f) => ({ id: sourceId, n: (f?.n ?? 0) + 1 }))
  }
  const openInGraph = (sourceId: string) => {
    setTab('graph')
    focus(sourceId)
  }

  return (
    <ReactFlowProvider>
      <main className="flex min-h-dvh flex-col md:h-dvh">
        <WorkspaceHeader ws={ws} onChange={refresh} />
        {error && (
          <p role="alert" className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive md:px-6">
            {error.message}
          </p>
        )}
        <div role="tablist" aria-label="Workspace views" className="flex gap-1 overflow-x-auto border-b border-border px-2 md:px-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors',
                tab === t.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <t.icon className="size-4" aria-hidden="true" />
              {t.label}
              {t.id === 'sources' && <span className="font-mono text-xs text-muted-foreground">{ws.sources.length}</span>}
              {t.id === 'notes' && <span className="font-mono text-xs text-muted-foreground">{ws.notes.length}</span>}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="flex min-h-[60dvh] min-w-0 flex-1 flex-col lg:min-h-0">
            {tab === 'graph' && (
              <TraceGraph ws={ws} selectedId={selectedId} onSelect={setSelectedId} focusId={focusId} onChange={refresh} mutate={mutate} />
            )}
            {tab === 'sources' && <SourceExplorer ws={ws} selectedId={selectedId} onSelect={setSelectedId} onChange={refresh} />}
            {tab === 'notes' && <NotesPanel ws={ws} onChange={refresh} onOpenSource={openInGraph} />}
            {tab === 'assistant' && <AnalysisPanel ws={ws} onChange={refresh} onOpenSource={openInGraph} />}
          </div>
          {(tab === 'graph' || tab === 'sources') && (
            <aside
              aria-label="Source inspector"
              className="w-full shrink-0 border-t border-border lg:w-96 lg:overflow-y-auto lg:border-l lg:border-t-0"
            >
              <NodeInspector ws={ws} source={selected} onNavigate={tab === 'graph' ? focus : setSelectedId} onChange={refresh} onClose={() => setSelectedId(null)} />
            </aside>
          )}
        </div>
      </main>
    </ReactFlowProvider>
  )
}
