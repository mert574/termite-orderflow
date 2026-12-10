import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { describe, expect, it } from 'vitest'
import { loadDocs, search } from './docs.ts'
import { createServer } from './server.ts'

async function connect(): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  await createServer().connect(serverSide)
  const client = new Client({ name: 'test', version: '0.0.0' })
  await client.connect(clientSide)
  return client
}

function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
  const [first] = result.content as { type: string; text: string }[]
  return first?.text ?? ''
}

describe('docs', () => {
  it('loads every page of the docs site', () => {
    const paths = loadDocs().map((d) => d.path)
    expect(paths).toEqual(expect.arrayContaining(['index', 'api', 'guide/getting-started', 'guide/data', 'guide/mcp']))
  })

  it('ranks the API section first for an API name', () => {
    const [first] = search(loadDocs(), 'buildHeatmap options')
    expect(first).toMatchObject({ path: 'api', heading: 'buildHeatmap' })
  })

  it('does not treat a # comment inside a code block as a heading', () => {
    const docs = loadDocs({ 'apps/docs/x.md': '# X\n\n```sh\n# not a heading\n```\n' })
    expect(docs[0]?.sections.map((s) => s.heading)).toEqual(['X'])
  })
})

describe('server', () => {
  it('offers the three tools', async () => {
    const client = await connect()
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual(['list_docs', 'read_doc', 'search_docs'])
  })

  it('finds and reads pages', async () => {
    const client = await connect()
    expect(textOf(await client.callTool({ name: 'search_docs', arguments: { query: 'FLAG_SNAPSHOT' } }))).toContain('page: guide/data')
    expect(textOf(await client.callTool({ name: 'read_doc', arguments: { path: '/api.md' } }))).toContain('function createChart')
  })

  it('returns an error for an unknown page', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'read_doc', arguments: { path: 'nope' } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain('api')
  })
})
