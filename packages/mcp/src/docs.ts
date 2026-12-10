/// <reference types="vite/client" />

// The user docs from apps/docs, put into the bundle at build time. The server
// never reads files at runtime, so the docs always match the package version.
const pages = import.meta.glob<string>('../../../apps/docs/**/*.md', { query: '?raw', import: 'default', eager: true })

export interface Section {
  heading: string
  text: string
}

export interface Doc {
  // Path inside the docs site without .md, for example "guide/getting-started".
  path: string
  title: string
  content: string
  sections: Section[]
}

export function loadDocs(files: Record<string, string> = pages): Doc[] {
  return Object.entries(files)
    .map(([file, raw]) => toDoc(file, raw))
    .sort((a, b) => a.path.localeCompare(b.path))
}

function toDoc(file: string, raw: string): Doc {
  const path = file.replace(/^.*apps\/docs\//, '').replace(/\.md$/, '')
  const { frontmatter, body } = splitFrontmatter(raw)
  const title = body.match(/^# (.+)$/m)?.[1] ?? frontmatter.match(/^\s+name: (.+)$/m)?.[1] ?? path
  const content = frontmatter ? `${frontmatterText(frontmatter)}\n\n${body}`.trim() : body.trim()
  return { path, title, content, sections: splitSections(title, content) }
}

function splitFrontmatter(raw: string): { frontmatter: string; body: string } {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?/)
  if (!match) return { frontmatter: '', body: raw }
  return { frontmatter: match[1]!, body: raw.slice(match[0].length) }
}

// The home page keeps its words in frontmatter. Keep the text lines, drop links.
function frontmatterText(frontmatter: string): string {
  return frontmatter
    .split('\n')
    .map((line) => line.match(/^\s*(?:name|text|tagline):\s*(.+)$/)?.[1])
    .filter((line): line is string => line !== undefined && !line.startsWith('/'))
    .join('\n')
}

// One section per heading. Text before the first ## belongs to the page title.
function splitSections(title: string, content: string): Section[] {
  const sections: Section[] = []
  let heading = title
  let lines: string[] = []
  let inCode = false
  const push = (): void => {
    const text = lines.join('\n').trim()
    if (text) sections.push({ heading, text })
  }
  for (const line of content.split('\n')) {
    if (line.startsWith('```')) inCode = !inCode
    const match = inCode ? null : line.match(/^#{1,3} (.+)$/)
    if (match) {
      push()
      heading = match[1]!
      lines = []
    } else {
      lines.push(line)
    }
  }
  push()
  return sections
}

export interface Hit {
  path: string
  heading: string
  text: string
  score: number
}

// Plain word match. A word in the heading counts more than one in the text.
// Sections that match more of the query words rank first.
export function search(docs: Doc[], query: string, limit = 5): Hit[] {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((w) => w.length > 1)
  if (words.length === 0) return []

  const hits: Hit[] = []
  for (const doc of docs) {
    for (const section of doc.sections) {
      const heading = section.heading.toLowerCase()
      const text = section.text.toLowerCase()
      let matched = 0
      let score = 0
      for (const word of words) {
        const inHeading = heading.includes(word) ? 1 : 0
        const inText = count(text, word)
        if (inHeading + inText > 0) matched++
        score += inHeading * 5 + Math.min(inText, 5)
      }
      if (matched > 0) hits.push({ path: doc.path, heading: section.heading, text: section.text, score: score * matched })
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}

function count(text: string, word: string): number {
  let n = 0
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + word.length)) n++
  return n
}
