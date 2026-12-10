import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { loadDocs, search, type Doc } from './docs.ts'

declare const __VERSION__: string

export function createServer(docs: Doc[] = loadDocs()): McpServer {
  const server = new McpServer(
    { name: 'termite-orderflow', version: typeof __VERSION__ === 'string' ? __VERSION__ : '0.0.0' },
    {
      instructions:
        'Docs for termite-orderflow, a browser library that draws order book heatmaps with WebGL2. ' +
        'Use search_docs to find how an API works, then read_doc for the full page. ' +
        'The api page lists every export.',
    },
  )

  server.registerTool(
    'list_docs',
    { description: 'List every docs page with its path and title.' },
    () => text(docs.map((d) => `${d.path}  ${d.title}`).join('\n')),
  )

  server.registerTool(
    'search_docs',
    {
      description: 'Find docs sections that match a query, such as "createChart options" or "binary format flags".',
      inputSchema: { query: z.string().describe('Words to look for'), limit: z.number().int().min(1).max(20).optional() },
    },
    ({ query, limit }) => {
      const hits = search(docs, query, limit ?? 5)
      if (hits.length === 0) return text(`Nothing matches "${query}". Try list_docs.`)
      return text(hits.map((h) => `## ${h.heading}\npage: ${h.path}\n\n${h.text}`).join('\n\n---\n\n'))
    },
  )

  server.registerTool(
    'read_doc',
    {
      description: 'Return a whole docs page by its path, for example "api" or "guide/getting-started".',
      inputSchema: { path: z.string().describe('Page path from list_docs') },
    },
    ({ path }) => {
      const clean = path.replace(/^\/+/, '').replace(/\.md$/, '')
      const doc = docs.find((d) => d.path === clean)
      if (!doc) return { ...text(`No page "${path}". Pages: ${docs.map((d) => d.path).join(', ')}`), isError: true }
      return text(doc.content)
    },
  )

  return server
}

function text(value: string): { content: [{ type: 'text'; text: string }] } {
  return { content: [{ type: 'text', text: value }] }
}
