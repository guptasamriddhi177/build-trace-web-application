import { Logo } from '@/components/logo'

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="grid-bg flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="glass w-full max-w-sm rounded-lg border border-border p-6 shadow-2xl">
        <Logo className="mb-8" />
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-muted-foreground">{subtitle}</p>
        {children}
      </div>
    </main>
  )
}
