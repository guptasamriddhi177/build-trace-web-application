import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { AuthShell } from '@/components/auth-shell'
import { getSession } from '@/lib/session'

export const metadata: Metadata = { title: 'Create account' }

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const session = await getSession()
  if (session?.user) redirect(next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard')
  return (
    <AuthShell title="Create your account" subtitle="Your investigations are private to your account.">
      <AuthForm mode="sign-up" next={next} />
    </AuthShell>
  )
}
