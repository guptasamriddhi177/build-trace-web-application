import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { SourceReference } from '@/lib/db/schema'
import { redactPersonalData, screenText } from '@/lib/safety'

export type NodeCategory =
  | 'website'
  | 'article'
  | 'organization'
  | 'topic'
  | 'claim'
  | 'reference'

export const NODE_CATEGORIES: NodeCategory[] = [
  'website',
  'article',
  'organization',
  'topic',
  'claim',
  'reference',
]

export type Provider =
  | 'wikipedia'
  | 'federal-register'
  | 'crossref'
  | 'gdelt'
  | 'hackernews'
  | 'url'
  | 'manual'

export const PROVIDER_LABELS: Record<Provider, string> = {
  wikipedia: 'Wikipedia',
  'federal-register': 'U.S. Federal Register (official)',
  crossref: 'Crossref scholarly index',
  gdelt: 'GDELT global news index',
  hackernews: 'Hacker News',
  url: 'Direct URL retrieval',
  manual: 'Added manually',
}

export type RetrievedSource = {
  title: string
  url: string | null
  snippet: string | null
  category: NodeCategory
  provider: Provider
  author: string | null
  publisher: string | null
  publishedAt: string | null
  classification: 'primary' | 'secondary' | 'unknown'
  references: SourceReference[]
  warnings: string[]
  safetyFlag: string | null
}

const UA = 'TRACE-Investigation-Bot/1.0 (+https://vercel.com; research tool)'
const TIMEOUT_MS = 8000

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

function stripHtml(input: string | null | undefined) {
  if (!input) return null
  return input
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

function attributionWarnings(s: Pick<RetrievedSource, 'author' | 'publisher' | 'publishedAt' | 'references'>) {
  const warnings: string[] = []
  if (!s.author) warnings.push('No author attribution found')
  if (!s.publisher) warnings.push('Publisher not identified')
  if (!s.publishedAt) warnings.push('Original publication date not found')
  if (s.references.length === 0) warnings.push('No supporting references detected')
  return warnings
}

function finalize(s: Omit<RetrievedSource, 'warnings' | 'safetyFlag'>): RetrievedSource {
  const combined = `${s.title} ${s.snippet ?? ''}`
  const safety = screenText(combined)
  if (safety.blocked) {
    return {
      ...s,
      title: 'Content withheld by TRACE safety screening',
      snippet: null,
      references: [],
      warnings: [safety.message],
      safetyFlag: safety.category,
    }
  }
  const snippet = s.snippet ? redactPersonalData(s.snippet) : null
  const warnings = attributionWarnings(s)
  if (snippet && snippet.redacted.length > 0) {
    warnings.push(`Personal data redacted: ${snippet.redacted.join(', ')}`)
  }
  return { ...s, snippet: snippet?.text ?? null, warnings, safetyFlag: null }
}

async function searchWikipedia(q: string): Promise<RetrievedSource[]> {
  type R = { query?: { search: { title: string; snippet: string; timestamp: string; pageid: number }[] } }
  const data = await fetchJson<R>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&origin=*&srsearch=${encodeURIComponent(q)}`,
  )
  return (data?.query?.search ?? []).map((r) =>
    finalize({
      title: r.title,
      url: `https://en.wikipedia.org/?curid=${r.pageid}`,
      snippet: stripHtml(r.snippet),
      category: 'topic',
      provider: 'wikipedia',
      author: 'Wikipedia contributors',
      publisher: 'Wikimedia Foundation',
      publishedAt: r.timestamp ? `Last revised ${r.timestamp.slice(0, 10)}` : null,
      classification: 'secondary',
      references: [{ title: 'Article references section', url: `https://en.wikipedia.org/?curid=${r.pageid}#References` }],
    }),
  )
}

async function searchFederalRegister(q: string): Promise<RetrievedSource[]> {
  type R = {
    results?: {
      title: string
      abstract: string | null
      html_url: string
      publication_date: string
      type: string
      agencies: { name: string }[]
      pdf_url: string | null
    }[]
  }
  const data = await fetchJson<R>(
    `https://www.federalregister.gov/api/v1/documents.json?per_page=4&order=relevance&conditions[term]=${encodeURIComponent(q)}`,
  )
  return (data?.results ?? []).map((r) =>
    finalize({
      title: r.title,
      url: r.html_url,
      snippet: r.abstract,
      category: 'organization',
      provider: 'federal-register',
      author: r.agencies?.map((a) => a.name).join(', ') || null,
      publisher: 'Office of the Federal Register (U.S. Government)',
      publishedAt: r.publication_date,
      classification: 'primary',
      references: r.pdf_url ? [{ title: `Official ${r.type} PDF`, url: r.pdf_url }] : [],
    }),
  )
}

async function searchCrossref(q: string): Promise<RetrievedSource[]> {
  type R = {
    message?: {
      items: {
        title?: string[]
        URL: string
        author?: { given?: string; family?: string }[]
        publisher?: string
        'container-title'?: string[]
        issued?: { 'date-parts'?: number[][] }
        abstract?: string
        'reference-count'?: number
      }[]
    }
  }
  const data = await fetchJson<R>(
    `https://api.crossref.org/works?rows=3&select=title,URL,author,publisher,container-title,issued,abstract,reference-count&query=${encodeURIComponent(q)}`,
  )
  return (data?.message?.items ?? [])
    .filter((r) => r.title?.[0])
    .map((r) => {
      const parts = r.issued?.['date-parts']?.[0]
      const refCount = r['reference-count'] ?? 0
      return finalize({
        title: r.title![0],
        url: r.URL,
        snippet:
          stripHtml(r.abstract)?.slice(0, 400) ??
          (r['container-title']?.[0] ? `Published in ${r['container-title'][0]}` : null),
        category: 'reference',
        provider: 'crossref',
        author:
          r.author
            ?.slice(0, 3)
            .map((a) => [a.given, a.family].filter(Boolean).join(' '))
            .join(', ') || null,
        publisher: r.publisher ?? null,
        publishedAt: parts ? parts.join('-') : null,
        classification: 'primary',
        references: refCount > 0 ? [{ title: `${refCount} cited works (via DOI record)`, url: r.URL }] : [],
      })
    })
}

async function searchGdelt(q: string): Promise<RetrievedSource[]> {
  type R = { articles?: { url: string; title: string; seendate: string; domain: string; sourcecountry: string }[] }
  const data = await fetchJson<R>(
    `https://api.gdeltproject.org/api/v2/doc/doc?mode=ArtList&format=json&maxrecords=5&sort=HybridRel&query=${encodeURIComponent(q)}`,
  )
  return (data?.articles ?? []).map((r) => {
    const d = r.seendate
    const date = d && d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null
    return finalize({
      title: r.title,
      url: r.url,
      snippet: `News coverage indexed from ${r.domain}${r.sourcecountry ? ` (${r.sourcecountry})` : ''}. Date reflects when GDELT first indexed the article.`,
      category: 'article',
      provider: 'gdelt',
      author: null,
      publisher: r.domain,
      publishedAt: date,
      classification: 'secondary',
      references: [],
    })
  })
}

async function searchHackerNews(q: string): Promise<RetrievedSource[]> {
  type R = { hits?: { title: string | null; url: string | null; author: string; created_at: string; objectID: string; num_comments: number }[] }
  const data = await fetchJson<R>(
    `https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=3&query=${encodeURIComponent(q)}`,
  )
  return (data?.hits ?? [])
    .filter((h) => h.title)
    .map((h) =>
      finalize({
        title: h.title!,
        url: h.url ?? `https://news.ycombinator.com/item?id=${h.objectID}`,
        snippet: `Community discussion with ${h.num_comments} comments. Discussion threads are opinions, not verification.`,
        category: 'website',
        provider: 'hackernews',
        author: h.author,
        publisher: h.url ? new URL(h.url).hostname : 'news.ycombinator.com',
        publishedAt: h.created_at?.slice(0, 10) ?? null,
        classification: 'secondary',
        references: [{ title: 'Discussion thread', url: `https://news.ycombinator.com/item?id=${h.objectID}` }],
      }),
    )
}

export async function searchAllProviders(query: string) {
  const settled = await Promise.allSettled([
    searchFederalRegister(query),
    searchWikipedia(query),
    searchCrossref(query),
    searchGdelt(query),
    searchHackerNews(query),
  ])
  const results: RetrievedSource[] = []
  const failed: string[] = []
  const names = ['Federal Register', 'Wikipedia', 'Crossref', 'GDELT', 'Hacker News']
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') results.push(...r.value)
    else failed.push(names[i])
  })
  const seen = new Set<string>()
  const unique = results.filter((r) => {
    const key = r.url ?? r.title
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return { results: unique, failed }
}

function isPrivateAddress(ip: string) {
  if (ip.includes(':')) {
    const v = ip.toLowerCase()
    return v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:127.') || v === '::'
  }
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  )
}

export async function assertPublicUrl(raw: string) {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('That does not look like a valid URL.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only http and https URLs can be retrieved.')
  }
  if (url.username || url.password) throw new Error('URLs with credentials are not allowed.')
  const host = url.hostname
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private or internal addresses cannot be retrieved.')
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error('Private or internal addresses cannot be retrieved.')
  }
  return url
}

function meta(html: string, names: string[]) {
  for (const name of names) {
    const re = new RegExp(
      `<meta[^>]+(?:property|name|itemprop)=["']${name}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${name}["']`,
      'i',
    )
    const m = html.match(re)
    const value = m?.[1] ?? m?.[2]
    if (value) return stripHtml(value)
  }
  return null
}

export async function retrieveUrl(raw: string): Promise<RetrievedSource> {
  let url = await assertPublicUrl(raw)
  let res: Response | null = null
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) {
      url = await assertPublicUrl(new URL(location, url).toString())
      continue
    }
    break
  }
  if (!res || !res.ok) throw new Error(`The site responded with status ${res?.status ?? 'unknown'}.`)
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('html')) throw new Error('Only HTML pages can be analyzed.')

  const reader = res.body?.getReader()
  let html = ''
  if (reader) {
    const decoder = new TextDecoder()
    while (html.length < 600_000) {
      const { done, value } = await reader.read()
      if (done) break
      html += decoder.decode(value, { stream: true })
    }
    reader.cancel().catch(() => {})
  }

  const title =
    meta(html, ['og:title', 'twitter:title']) ?? stripHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]) ?? url.hostname
  const description = meta(html, ['og:description', 'description', 'twitter:description'])
  const author = meta(html, ['author', 'article:author', 'parsely-author', 'dc.creator'])
  const publisher = meta(html, ['og:site_name', 'publisher', 'application-name']) ?? url.hostname
  const publishedAt = meta(html, ['article:published_time', 'datePublished', 'pubdate', 'date', 'dc.date', 'parsely-pub-date'])
  const ogType = meta(html, ['og:type'])

  const refs: SourceReference[] = []
  const seen = new Set<string>()
  const linkRe = /<a[^>]+href=["'](https?:\/\/[^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi
  let m: RegExpExecArray | null
  while ((m = linkRe.exec(html)) && refs.length < 12) {
    try {
      const href = new URL(m[1])
      if (href.hostname === url.hostname) continue
      const key = href.toString()
      if (seen.has(key)) continue
      seen.add(key)
      const text = stripHtml(m[2]) || href.hostname
      if (text.length < 3) continue
      refs.push({ title: text.slice(0, 120), url: key })
    } catch {
      // ignore malformed links
    }
  }

  const isArticle = ogType === 'article' || Boolean(publishedAt)
  const host = url.hostname
  const official = /\.(gov|mil)$|\.gov\.[a-z]{2}$|\.europa\.eu$|\bwho\.int$|\bun\.org$/.test(host)

  return finalize({
    title: title.slice(0, 300),
    url: url.toString(),
    snippet: description?.slice(0, 500) ?? null,
    category: official ? 'organization' : isArticle ? 'article' : 'website',
    provider: 'url',
    author,
    publisher,
    publishedAt,
    classification: official ? 'primary' : isArticle ? 'secondary' : 'unknown',
    references: refs,
  })
}

export function detectInputType(input: string): 'url' | 'question' | 'topic' {
  const trimmed = input.trim()
  if (/^https?:\/\//i.test(trimmed)) return 'url'
  if (/\?$/.test(trimmed) || /^(who|what|when|where|why|how|is|are|does|did|can)\b/i.test(trimmed)) return 'question'
  return 'topic'
}

export function toSearchTerms(input: string) {
  return input
    .replace(/[?!.,;:"]/g, ' ')
    .replace(/\b(who|what|when|where|why|how|is|are|does|did|can|the|a|an|of|to|in|on|for|and|or|was|were|do)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}
