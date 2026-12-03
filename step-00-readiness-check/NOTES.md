## Step 00 plan

### What I'm building
Setting up my local development environment, verifying the seven prerequisite skills (Git, terminal, TypeScript, HTTP/JSON, SQL, secrets, and agentic workflow), and recording my baseline tool versions and free-tier plan checks in NOTES.md.

### How I'll know it's done
- 
ode (v24+), 
pm, git, 
px wrangler, and opencode all print valid versions
- All seven readiness checks in step-00-readiness-check/README.md are verified
- step-00-readiness-check/NOTES.md is committed, tagged step-00-done, and pushed to muaza9241-cloud/learn-mcp

### What the AI may do
- Without asking: read files, draft notes
- Ask me first: install packages, modify files outside the current step
- Never: commit or push to GitHub, expose secrets or keys, touch other step folders

---

## Tool Versions & Free Stack Verified (2026-12-04)
- **Node.js:** v26.14.0
- **npm:** 11.21.3
- **Git:** 2.55.0.windows.5
- **Wrangler:** 4.171.0
- **Free Coding Agent:** OpenCode v1.19.6 (opencode-ai)
- **Free Services Checked (2026-12-04):** GitHub Free (public fork), Cloudflare Workers Free Tier (100,000 requests/day), Neon Free Tier (0.5 GB), MCP Inspector (local), claude.ai & ChatGPT free plans.

## Seven Readiness Checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Yes | Forked panaversity/learn-mcp to muaza9241-cloud/learn-mcp, cloned locally, verified diff review, commit, tag, and push workflow. |
| 2. The terminal | Yes | Installed Node.js LTS, configured Windows PowerShell execution policy (RemoteSigned), verified tool versions and session-scoped environment variables ($env:STOCKROOM_ENV). |
| 3. Reading TypeScript | Yes | Reviewed Zod validation (safeParse, .int().positive()), sync/await with etch, and HTTP status error handling without running the snippet. |
| 4. HTTP, JSON and APIs | Yes | Verified HTTP status codes (200, 404), pplication/json content-type headers, JSON body fields (default_branch), and Authorization: Bearer headers. |
| 5. SQL basics | Yes | Verified SELECT, INNER JOIN, WHERE filtering prior to GROUP BY, SUM(), and primary/foreign key constraints. |
| 6. Keeping secrets safe | Yes | Verified .gitignore exclusion of .dev.vars, production secrets via wrangler secret put, and immediate key rotation if a secret leaks publicly. |
| 7. Working with Claude / OpenCode safely | Yes | Configured Quratulain Zero-Cost AI Workflow rules: plan first in NOTES.md, human-in-the-loop approvals, and manual Git commits/pushes only. |

## Done by hand or skipped
- **Paid Claude Code / Anthropic API:** Replaced with OpenCode CLI (1.19.6) using free models (mimo-v2.6-flash-free, Nemotron, Big Pickle) following docs/quratulain-zero-cost-ai-workflow.md.

## Reflection
- **What I learned:** I learned how to configure a zero-cost MCP development environment with Node.js, Wrangler, Git, and OpenCode, and verified core TypeScript, HTTP, SQL, and secret-safety habits.
- **What was hard and how I got past it:** Windows PowerShell blocked npm/npx scripts by default and npm 11 blocked OpenCode's postinstall script; I resolved both by setting RemoteSigned execution policy for the current user and running 
pm install -g --allow-scripts=opencode-ai opencode-ai.
- **What I will learn next on my own:** Next, I will use OpenCode and the MCP Inspector in Step 01 to build, test, and deploy my first minimal remote MCP server on Cloudflare Workers.
