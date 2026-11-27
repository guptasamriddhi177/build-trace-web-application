import { BookMarked, Building2, FileText, Globe, Hash, MessageSquareQuote, type LucideIcon } from 'lucide-react'
import type { NodeCategory } from '@/lib/sources'

export const CATEGORY_META: Record<NodeCategory, { label: string; icon: LucideIcon; color: string }> = {
  website: { label: 'Website', icon: Globe, color: 'var(--chart-1)' },
  article: { label: 'Article', icon: FileText, color: 'var(--chart-2)' },
  organization: { label: 'Organization', icon: Building2, color: 'var(--chart-3)' },
  topic: { label: 'Topic', icon: Hash, color: 'var(--chart-6)' },
  claim: { label: 'Claim', icon: MessageSquareQuote, color: 'var(--chart-4)' },
  reference: { label: 'Reference', icon: BookMarked, color: 'var(--chart-5)' },
}

export function categoryMeta(cat: string) {
  return CATEGORY_META[(cat in CATEGORY_META ? cat : 'website') as NodeCategory]
}
