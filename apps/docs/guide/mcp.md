# AI agents (MCP)

`termite-orderflow-mcp` is an MCP server that gives your coding agent these
docs. It runs locally and needs no network.

## Claude Code

```sh
claude mcp add termite-orderflow -- npx -y termite-orderflow-mcp
```

## Other clients

```json
{
  "mcpServers": {
    "termite-orderflow": {
      "command": "npx",
      "args": ["-y", "termite-orderflow-mcp"]
    }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `list_docs` | Lists every page with its path and title |
| `search_docs` | Finds the sections that match a query |
| `read_doc` | Returns a whole page by path, for example `api` |

The docs in the server match the version of the package you run.
