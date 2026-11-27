import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { AuthShell } from '@/components/auth-shell'
import { getSession } from '@/lib/session'

export const metadata: Metadata = { title: 'Sign in' }

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const session = await getSession()
  if (session?.user) redirect('/dashboard')
  return (
    <AuthShell title="Sign in" subtitle="Return to your investigations.">
      <AuthForm mode="sign-in" next={next} />
    </AuthShell>
  )
}
