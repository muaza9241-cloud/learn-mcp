## Live MCP URL
https://learn-mcp-step-02.muaza9241.workers.dev/mcp

## Step 02 plan

### What I'm building
A stateless remote MCP server (learn-mcp-step-02) on Cloudflare Workers backed by a Workers KV namespace (NOTES, ID: 803fe41176e42c39c2b57b2b9477f1a) that provides four well-designed account notes tools (create_note, list_notes, get_note, delete_note) with strict Zod schemas, structured outputs, tool annotations, and recoverable error handling.

### How I'll know it's done
- 
pm run typecheck (wrangler types && tsc) passes with zero errors
- MCP Inspector confirms 	ools/list (with annotations & schemas) and 	ools/call against local wrangler dev
- Live server deployed at https://learn-mcp-step-02.muaza9241.workers.dev/mcp and verified in claude.ai (claude.png)
- Before/after comparison file (TOOL-DESIGN-COMPARISON.md) added showing bad vs. good tool design

### Problems and fixes
- Port 8787 was occupied by the local Step 01 server during dev testing; Wrangler automatically bound Step 02 locally on port 8788 (http://127.0.0.1:8788/mcp) and MCP Inspector verified all 4 tools cleanly.

### Done by hand or skipped
- Created the Cloudflare Workers KV namespace (NOTES, ID 803fe41176e42c39c2b57b2b9477f1a) and ran 
px wrangler deploy by hand.
- Verified the live server and tool annotations (eadOnlyHint vs destructiveHint) in claude.ai (claude.png).
- Skipped chatgpt.png custom MCP connector test because Developer Mode / custom MCP connectors require a paid ChatGPT subscription (following the zero-cost workflow).

### Reflection
1. Clear, user-centered tool names and descriptions (create_note, list_notes, get_note, delete_note) allowed Claude to automatically choose the right sequence of tools from natural prompts without naming any tool.
2. Adding eadOnlyHint and destructiveHint annotations immediately surfaced accurate permission categories in Claude's connector settings.
3. Returning structured JSON alongside concise text summaries and recoverable error messages keeps both the LLM and client UI reliable across stateless Cloudflare Workers invocations.
