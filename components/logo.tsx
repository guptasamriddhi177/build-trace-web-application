import Link from 'next/link'
import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('size-5', className)}>
      <circle cx="5" cy="6" r="2.2" className="fill-primary" />
      <circle cx="19" cy="5" r="1.6" className="fill-cyan" />
      <circle cx="12" cy="13" r="2.6" className="stroke-foreground" strokeWidth="1.5" />
      <circle cx="18" cy="19" r="1.8" className="fill-primary" />
      <path d="M6.8 7.2 10 11M14.3 11.6 18 6.3M13.8 15 16.8 17.6" className="stroke-muted-foreground" strokeWidth="1.2" />
    </svg>
  )
}

export function Logo({ href = '/', className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn('flex items-center gap-2', className)} aria-label="TRACE home">
      <LogoMark />
      <span className="font-mono text-sm font-semibold tracking-[0.3em]">TRACE</span>
    </Link>
  )
}
