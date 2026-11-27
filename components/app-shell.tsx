'use client'

import { Bookmark, History, LayoutGrid, LogOut, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Logo } from '@/components/logo'
import { ThemeToggle } from '@/components/theme-toggle'
import { authClient } from '@/lib/auth-client'
import { cn } from '@/lib/utils'

const NAV = [
  { href: '/dashboard', label: 'Investigations', icon: LayoutGrid },
  { href: '/new', label: 'New investigation', icon: Plus },
  { href: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { href: '/history', label: 'Search history', icon: History },
]

export function AppShell({ user, children }: { user: { name: string; email: string }; children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()

  const signOut = async () => {
    await authClient.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-border bg-card/40 md:sticky md:top-0 md:h-dvh md:w-60 md:border-b-0 md:border-r">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo href="/dashboard" />
          <div className="md:hidden">
            <ThemeToggle />
          </div>
        </div>
        <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-0">
          {NAV.map((item) => {
            const active = pathname === item.href || (item.href === '/dashboard' && pathname.startsWith('/investigations'))
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors',
                  active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )}
              >
                <item.icon className="size-4" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto hidden flex-col gap-3 border-t border-border p-4 md:flex">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={signOut}
              className="inline-flex h-8 flex-1 items-center justify-center gap-2 rounded-md border border-border text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mx-2 mb-2 inline-flex items-center gap-2 self-start rounded-md px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground md:hidden"
        >
          <LogOut className="size-3.5" aria-hidden="true" />
          Sign out
        </button>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
