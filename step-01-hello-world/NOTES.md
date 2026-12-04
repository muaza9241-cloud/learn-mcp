## Live MCP URL
https://learn-mcp-step-01.muaza9241.workers.dev/mcp

## Step 01 plan

### What I'm building
A minimal stateless remote MCP server in TypeScript on Cloudflare Workers (`learn-mcp-step-01`) exposing two tools (`greet` and `get_time`) over Streamable HTTP at `/mcp`, connected to Claude and ChatGPT.

### How I'll know it's done
- `npm run typecheck` (`wrangler types && tsc`) passes with zero errors
- `npm test` (Vitest + `@cloudflare/vitest-plugin`) passes concurrent `greet` calls without state leaks
- MCP Inspector confirms `tools/list` and `tools/call` for `greet` and `get_time` at `http://localhost:8787/mcp`
- Live deployment at `https://learn-mcp-step-01.muaza9241.workers.dev/mcp` tested in `claude.ai`

### What the AI may do
- Without asking: read files, edit files in `step-01-hello-world`, run `npm run typecheck` and `npm test`
- Ask me first: install packages, publish/deploy to Cloudflare, change configuration files
- Never: commit or push to Git, show or copy secrets/keys, touch other step folders

### Problems and fixes
- **MCP Inspector fetch failure & `compatibility_date` error:** Resolved `wrangler.jsonc` configuration and verified `npx wrangler dev` locally before testing `tools/list` and `tools/call` on `http://localhost:8787/mcp`.
- **Cloudflare OAuth CSRF login error:** Re-authorized Wrangler CLI, registered the `muaza9241` `workers.dev` subdomain, and deployed `learn-mcp-step-01` cleanly.

### Done by hand or skipped
- Authorized Cloudflare Wrangler CLI and registered the `workers.dev` subdomain manually.
- Connected `https://learn-mcp-step-01.muaza9241.workers.dev/mcp` as a custom connector in `claude.ai` and tested the `greet` tool by hand.
- Committed, tagged (`step-01-done`), and pushed manually via GitHub Desktop.

## Reflection
- Built and deployed my first stateless remote MCP server (`learn-mcp-step-01`) on Cloudflare Workers for $0 using OpenCode free models.
- Verified tool execution directly via `npm run typecheck` and the MCP Inspector rather than relying on model summaries.
- Resolved Wrangler OAuth and `workers.dev` subdomain setup manually to publish a live `/mcp` endpoint.