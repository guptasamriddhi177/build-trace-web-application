import type { Metadata } from 'next'
import { NewInvestigationForm } from '@/components/new-investigation-form'
import { PageHeader } from '@/components/page-header'

export const metadata: Metadata = { title: 'New investigation' }

export default async function NewPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  return (
    <main>
      <PageHeader
        eyebrow="New investigation"
        title="Open a new lead"
        description="TRACE retrieves your input server-side and searches official and public indexes for related sources."
      />
      <div className="px-4 py-6 md:px-8">
        <NewInvestigationForm initial={q?.slice(0, 500)} />
      </div>
    </main>
  )
}
