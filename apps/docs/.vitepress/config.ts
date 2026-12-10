import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'termite-orderflow',
  description: 'Order flow charts for the browser, drawn with WebGL2',
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'API', link: '/api' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting started', link: '/guide/getting-started' },
          { text: 'Your own data', link: '/guide/data' },
          { text: 'AI agents (MCP)', link: '/guide/mcp' },
        ],
      },
      { text: 'API', link: '/api' },
    ],
    search: { provider: 'local' },
    socialLinks: [{ icon: 'github', link: 'https://github.com/mert574/termite-orderflow' }],
  },
})
