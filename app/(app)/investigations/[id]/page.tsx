import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Workspace } from '@/components/workspace/workspace'
import { loadWorkspace } from '@/lib/data'
import { requireUser } from '@/lib/session'
import type { WorkspaceJSON } from '@/lib/workspace-types'

export const metadata: Metadata = { title: 'Investigation workspace' }

export default async function InvestigationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const data = await loadWorkspace(user.id, id)
  if (!data) notFound()
  const initial = JSON.parse(JSON.stringify(data)) as WorkspaceJSON
  return <Workspace id={id} initial={initial} />
}
