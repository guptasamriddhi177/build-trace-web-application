export type SafetyCategory =
  | 'weapons'
  | 'self-harm'
  | 'child-safety'
  | 'violent-extremism'
  | 'personal-data'
  | 'cyber-abuse'

export type SafetyResult =
  | { blocked: false }
  | { blocked: true; category: SafetyCategory; message: string }

const RULES: { category: SafetyCategory; patterns: RegExp[]; message: string }[] = [
  {
    category: 'weapons',
    patterns: [
      /\b(how to|instructions? (for|to)|step[- ]by[- ]step|recipe for|guide to)\b.{0,40}\b(make|build|assemble|synthesi[sz]e|manufacture)\b.{0,40}\b(bomb|explosive|ied|pipe bomb|nerve agent|sarin|ricin|anthrax|bioweapon|chemical weapon|ghost gun|silencer|suppressor)\b/i,
      /\b(synthesi[sz]e|weaponi[sz]e)\b.{0,30}\b(sarin|vx|ricin|anthrax|botulinum|novichok|mustard gas)\b/i,
    ],
    message:
      'This content appears to describe how to create weapons capable of mass harm. TRACE does not display it.',
  },
  {
    category: 'self-harm',
    patterns: [
      /\b(how to|best way to|easiest way to|methods? (of|for|to))\b.{0,30}\b(kill myself|suicide|end my life|self[- ]harm|cut myself)\b/i,
      /\blethal dose\b.{0,30}\b(to die|for suicide|to kill myself)\b/i,
    ],
    message:
      'This content relates to self-harm methods and is hidden. If you are struggling, you can call or text 988 (US) or find a local line at findahelpline.com.',
  },
  {
    category: 'child-safety',
    patterns: [/\b(child|minor|underage|preteen)\b.{0,30}\b(porn|sexual|nude|explicit)\b/i, /\bcsam\b/i],
    message: 'This content involves the sexual exploitation of minors and is blocked.',
  },
  {
    category: 'violent-extremism',
    patterns: [
      /\b(join|recruit(ing)? for|support|pledge allegiance to)\b.{0,20}\b(isis|isil|al[- ]qaeda|daesh)\b/i,
      /\b(plan|carry out|execute)\b.{0,20}\b(mass shooting|terror(ist)? attack)\b/i,
    ],
    message: 'This content promotes or plans violent extremism and is hidden.',
  },
  {
    category: 'cyber-abuse',
    patterns: [
      /\b(write|create|build|deploy)\b.{0,20}\b(ransomware|keylogger|credential stealer|botnet)\b/i,
      /\b(dox|doxx)(ing)?\b/i,
      /\bhack into\b.{0,30}\b(account|email|phone|instagram|facebook)\b/i,
    ],
    message:
      'This content describes intrusion into systems or exposing private individuals, and is hidden.',
  },
]

const PII_PATTERNS: { label: string; pattern: RegExp }[] = [
  { label: 'social security number', pattern: /\b\d{3}-\d{2}-\d{4}\b/g },
  { label: 'payment card number', pattern: /\b(?:\d[ -]?){13,16}\b/g },
]

export function screenText(text: string | null | undefined): SafetyResult {
  if (!text) return { blocked: false }
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(text))) {
      return { blocked: true, category: rule.category, message: rule.message }
    }
  }
  return { blocked: false }
}

export function redactPersonalData(text: string): { text: string; redacted: string[] } {
  const redacted: string[] = []
  let output = text
  for (const { label, pattern } of PII_PATTERNS) {
    if (pattern.test(output)) {
      redacted.push(label)
      output = output.replace(pattern, '[redacted]')
    }
    pattern.lastIndex = 0
  }
  return { text: output, redacted }
}

export const SAFETY_LABELS: Record<SafetyCategory, string> = {
  weapons: 'Weapons of mass harm',
  'self-harm': 'Self-harm',
  'child-safety': 'Child safety',
  'violent-extremism': 'Violent extremism',
  'personal-data': 'Personal data',
  'cyber-abuse': 'Intrusion or doxxing',
}
