import {
  BrainCircuit,
  FileDown,
  Fingerprint,
  GitBranch,
  KeyRound,
  Link2,
  NotebookPen,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'

const STEPS = [
  {
    n: '01',
    title: 'Enter a lead',
    body: 'Paste a URL, an article, a topic or a research question. TRACE opens a dedicated workspace for it.',
  },
  {
    n: '02',
    title: 'Collect sources',
    body: 'TRACE retrieves the page server-side and queries official and public indexes for related material.',
  },
  {
    n: '03',
    title: 'Map the evidence',
    body: 'Every source becomes a node. Drag, connect and filter them to see how claims relate.',
  },
  {
    n: '04',
    title: 'Analyze and export',
    body: 'Ask the assistant to compare claims and find gaps, then export a clean research report.',
  },
]

const FEATURES = [
  { icon: ScanSearch, title: 'Server-side retrieval', body: 'Pages are fetched on the server with private-network blocking, timeouts and size limits.' },
  { icon: GitBranch, title: 'Trace graph', body: 'An interactive node graph with zoom, drag, connect, inspect, filter and neighbor navigation.' },
  { icon: Fingerprint, title: 'Attribution checks', body: 'Publication date, author, publisher and primary or secondary classification for every source.' },
  { icon: BrainCircuit, title: 'Research assistant', body: 'Summaries, claim comparison, contradictions and gaps, with facts, claims and AI interpretation kept separate.' },
  { icon: NotebookPen, title: 'Research notes', body: 'Notes, observations, evidence and key findings attached to the investigation or a specific source.' },
  { icon: KeyRound, title: 'Private access codes', body: 'Lock a sensitive investigation behind a hashed access code. Content stays hidden until it is unlocked.' },
  { icon: ShieldAlert, title: 'Safety screening', body: 'Dangerous material is withheld with a warning instead of being displayed, and personal data is redacted.' },
  { icon: FileDown, title: 'Exportable reports', body: 'Download Markdown or JSON reports with sources, connections, findings and analysis.' },
]

const PROVIDERS = [
  { name: 'U.S. Federal Register', kind: 'Official government documents, rules and notices', tag: 'Primary' },
  { name: 'Crossref', kind: 'Scholarly works with DOI metadata', tag: 'Primary' },
  { name: 'Wikipedia', kind: 'Encyclopedic background and reference lists', tag: 'Secondary' },
  { name: 'GDELT', kind: 'Global news coverage index', tag: 'Secondary' },
  { name: 'Hacker News', kind: 'Technical community discussion', tag: 'Secondary' },
  { name: 'Any public URL', kind: 'Metadata, outbound references and attribution', tag: 'Varies' },
]

export function HowItWorks() {
  return (
    <section id="how" className="border-t border-border py-20">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">How it works</p>
        <h2 className="mt-3 max-w-xl text-balance text-3xl font-semibold tracking-tight">From a single lead to a mapped investigation.</h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="flex flex-col gap-3 bg-background p-6">
              <span className="font-mono text-xs text-cyan">{s.n}</span>
              <h3 className="font-medium">{s.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Features() {
  return (
    <section id="features" className="border-t border-border py-20">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Features</p>
        <h2 className="mt-3 max-w-xl text-balance text-3xl font-semibold tracking-tight">Built like an instrument, not a toy.</h2>
        <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex flex-col gap-2 border-l border-border pl-4">
              <f.icon className="size-5 text-cyan" aria-hidden="true" />
              <h3 className="mt-1 font-medium">{f.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Sources() {
  return (
    <section id="sources" className="border-t border-border py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-[1fr_1.4fr] md:px-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Connected sources</p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight">Real indexes. Real documents.</h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            TRACE queries live public APIs every time you search. It labels where each result came from and never pretends a
            source has been independently verified.
          </p>
        </div>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {PROVIDERS.map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-start gap-3">
                <Link2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.kind}</p>
                </div>
              </div>
              <span className="shrink-0 rounded border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {p.tag}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function Safety() {
  return (
    <section id="safety" className="border-t border-border py-20">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <div className="grid gap-8 rounded-lg border border-border bg-card p-6 md:grid-cols-[auto_1fr] md:p-10">
          <ShieldCheck className="size-8 text-success" aria-hidden="true" />
          <div className="flex flex-col gap-4">
            <h2 className="text-balance text-2xl font-semibold tracking-tight">Safety rules are enforced on the server.</h2>
            <div className="grid gap-6 text-sm leading-relaxed text-muted-foreground md:grid-cols-3">
              <p>
                <span className="font-medium text-foreground">Dangerous content is withheld.</span> Material describing weapons
                of mass harm, self-harm methods, child exploitation, violent extremism or intrusion is replaced with a warning.
              </p>
              <p>
                <span className="font-medium text-foreground">Personal data is redacted.</span> Identifiers like social security
                and card numbers are removed from excerpts, and doxxing requests are refused.
              </p>
              <p>
                <span className="font-medium text-foreground">Private investigations stay private.</span> Every record is scoped
                to your account, and access codes are stored only as salted hashes.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 text-sm text-muted-foreground md:flex-row md:items-end md:justify-between md:px-6">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-sm font-semibold tracking-[0.3em] text-foreground">TRACE</p>
          <p>The internet leaves clues. Follow them.</p>
        </div>
        <div className="flex flex-col gap-1 md:text-right">
          <p>An independent digital investigation workspace.</p>
          <p className="text-xs">
            Results come from third-party public sources and are not independently verified. AI output is interpretation, not fact.
          </p>
        </div>
      </div>
    </footer>
  )
}
