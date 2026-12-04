## Live MCP URL
https://learn-mcp-step-03.muaza9241.workers.dev/mcp

## Step 03 plan

### What I'm building
A remote MCP server (learn-mcp-step-03) on Cloudflare Workers backed by the NOTES KV namespace (803fe41176e42c39c2b57b2b9477f1a) that extends our notes tools with MCP **Resources** (static and templated 
ote:// URIs) and the reusable **summarize_notes** MCP **Prompt** (with optional tag filtering).

### How I'll know it's done
- 
pm run typecheck (wrangler types && tsc) passes with zero errors
- Live server deployed at https://learn-mcp-step-03.muaza9241.workers.dev/mcp and verified in claude.ai (claude-step03.png)
- NOTES.md updated with live URL and reflection, committed, and tagged as step-03-done

### Problems and fixes
- Initially ran 
px wrangler deploy before 
pm install inside step-03-resources-and-prompts; running 
pm install and 
pm run typecheck first resolved the dependency error and deployed cleanly.
- Encountered an OAuth registration error in claude.ai caused by a trailing ) in the pasted connector URL (/mcp)); removing the stale connector and re-adding the clean /mcp URL connected immediately.

### Done by hand or skipped
- Ran 
pm install, 
pm run typecheck, and 
px wrangler deploy by hand.
- Verified live server tools, resources, and summarize_notes prompt in claude.ai (claude-step03.png).
- Skipped ChatGPT custom connector test because custom MCP connectors require a paid plan (following the zero-cost workflow).

### Reflection
1. MCP Resources let the client attach structured note context (
ote:// URIs) directly into the conversation without burning tool calls just to browse data.
2. Reusable MCP Prompts like summarize_notes standardize common workflows with optional parameters so users get consistent summaries with one click.
3. Combining tools (mutations), resources (read-only context), and prompts (guided workflows) makes the MCP server feel like a complete native app inside Claude.
