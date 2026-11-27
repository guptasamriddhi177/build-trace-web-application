import { GraphPreview } from '@/components/landing/graph-preview'
import { HeroSearch } from '@/components/landing/hero-search'
import { NetworkBackground } from '@/components/landing/network-background'
import { Features, HowItWorks, Safety, SiteFooter, Sources } from '@/components/landing/sections'
import { SiteHeader } from '@/components/landing/site-header'
import { getSession } from '@/lib/session'

export default async function HomePage() {
  const session = await getSession()
  const signedIn = Boolean(session?.user)

  return (
    <div className="min-h-dvh">
      <SiteHeader signedIn={signedIn} />
      <main>
        <section className="relative overflow-hidden">
          <NetworkBackground />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 md:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-28">
            <div className="flex flex-col gap-6">
              <p className="inline-flex w-fit items-center gap-2 rounded border border-border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-cyan" aria-hidden="true" />
                Digital investigation workspace
              </p>
              <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                EVERYTHING LEAVES A <span className="text-primary">TRACE</span>.
              </h1>
              <p className="max-w-lg text-pretty text-lg text-muted-foreground">
                Explore information. Connect evidence. Follow the trail.
              </p>
              <HeroSearch signedIn={signedIn} />
            </div>
            <GraphPreview />
          </div>
        </section>
        <HowItWorks />
        <Features />
        <Sources />
        <Safety />
      </main>
      <SiteFooter />
    </div>
  )
}
