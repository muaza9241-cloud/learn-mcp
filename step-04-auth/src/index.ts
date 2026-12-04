import {
  McpServer,
  ResourceNotFoundError,
  ResourceTemplate,
} from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { requireMcpAuth } from "@better-auth/mcp";
import { AsyncLocalStorage } from "node:async_hooks";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { auth } from "./auth";
import { NotesRepository, NoteSchema } from "./notes";
import { consentPage, signInPage, signUpPage } from "./pages";
import {
  canListCompanyMembers,
  companyMembersForbiddenMessage,
  readStringClaim,
  type Identity,
} from "./tenant";

const identityStore = new AsyncLocalStorage<Identity>();
const executionStore = new AsyncLocalStorage<ExecutionContext>();

function currentIdentity(): Identity {
  const identity = identityStore.getStore();
  if (!identity) {
    throw new Error("No company identity was attached to this request.");
  }
  return identity;
}

interface MemberRow {
  organizationId: string;
  role: string;
}

async function resolveIdentity(claims: unknown): Promise<Identity | null> {
  const record = (claims ?? {}) as Record<string, unknown>;
  const userId = readStringClaim(record, "sub");
  if (!userId) return null;

  const tokenOrgId = readStringClaim(
    record,
    "org_id",
    "organizationId",
    "activeOrganizationId",
    "org",
  );

  const statement = tokenOrgId
    ? env.DB.prepare(
        `SELECT organizationId, role FROM member WHERE userId = ? AND organizationId = ? LIMIT 1`,
      ).bind(userId, tokenOrgId)
    : env.DB.prepare(
        `SELECT organizationId, role FROM member WHERE userId = ? ORDER BY createdAt ASC LIMIT 1`,
      ).bind(userId);

  const membership = await statement.first<MemberRow>();
  if (!membership) return null;

  return {
    userId,
    orgId: membership.organizationId,
    role: membership.role,
  };
}

function createServer(onResourcesChanged: () => void) {
  const server = new McpServer({
    name: "learn-mcp-step-04",
    version: "1.0.0",
  });

  const notesTemplate = new ResourceTemplate("note://{id}", {
    list: async () => {
      const notes = new NotesRepository(env.NOTES, currentIdentity());
      const saved = await notes.list(1000);

      return {
        resources: saved.map((note) => ({
          uri: `note://${note.id}`,
          name: note.title,
          title: note.title,
          description: `Account note created ${note.createdAt}.`,
          mimeType: "text/markdown",
        })),
      };
    },
  });

  server.registerResource(
    "note",
    notesTemplate,
    {
      title: "Stockroom account note",
      description:
        "A saved account note. Attach one to bring the note's text into the conversation.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const id = Array.isArray(variables.id) ? variables.id[0] : variables.id;
      const note = await new NotesRepository(env.NOTES, currentIdentity()).get(
        id ?? "",
      );

      if (!note) {
        throw new ResourceNotFoundError(uri.href);
      }

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: note.content,
          },
        ],
      };
    },
  );

  server.registerTool(
    "create_note",
    {
      title: "Create note",
      description:
        "Save a new account note for the signed-in Stockroom user, such as a call summary or a follow-up reminder. Use this when the user wants to record something new; it returns the saved note with its id and creation time.",
      inputSchema: z.object({
        title: z
          .string()
          .trim()
          .min(1, "Title is required.")
          .max(200, "Title must be 200 characters or fewer.")
          .describe(
            "Short title for the note, for example 'Call with Ali at Karachi Foods'.",
          ),
        content: z
          .string()
          .trim()
          .min(1, "Content is required.")
          .max(10_000, "Content must be 10,000 characters or fewer.")
          .describe(
            "The full note text, such as what was discussed and what to do next.",
          ),
      }),
      outputSchema: NoteSchema,
    },
    async ({ title, content }) => {
      try {
        const note = await new NotesRepository(
          env.NOTES,
          currentIdentity(),
        ).create(title, content);
        onResourcesChanged();

        return {
          structuredContent: note,
          content: [
            {
              type: "text",
              text: `Saved note "${note.title}" with id ${note.id}.`,
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "The note could not be saved right now. Please try again.",
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "list_notes",
    {
      title: "List notes",
      description:
        "List the signed-in user's saved account notes, newest first. Use this when the user wants to browse or recall their notes. Optionally filter by a word or phrase that appears in a note's title or content, and cap how many are returned.",
      inputSchema: z.object({
        limit: z
          .number()
          .int()
          .min(1, "Limit must be at least 1.")
          .max(50, "Limit must be 50 or fewer.")
          .optional()
          .describe(
            "Maximum number of notes to return, from 1 to 50. Defaults to 10.",
          ),
        query: z
          .string()
          .trim()
          .min(1, "Query must not be empty.")
          .max(200, "Query must be 200 characters or fewer.")
          .optional()
          .describe(
            "Only return notes whose title or content contains this word or phrase.",
          ),
      }),
      outputSchema: z.object({
        notes: z.array(NoteSchema).describe("The matching notes, newest first."),
        count: z.number().int().describe("How many notes are in this result."),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit, query }) => {
      try {
        const result = await new NotesRepository(
          env.NOTES,
          currentIdentity(),
        ).list(limit ?? 10, query);

        return {
          structuredContent: { notes: result, count: result.length },
          content: [
            {
              type: "text",
              text:
                result.length === 0
                  ? "No notes found."
                  : `Found ${result.length} note${result.length === 1 ? "" : "s"}: ${result.map((note) => note.title).join("; ")}.`,
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "The notes could not be listed right now. Please try again.",
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "get_note",
    {
      title: "Get note",
      description:
        "Read one of the signed-in user's saved account notes by its id. Use this when the user asks to open or see the full text of a specific note, such as after listing notes and choosing one.",
      inputSchema: z.object({
        id: z
          .string()
          .trim()
          .min(1, "Note id is required.")
          .max(200, "Note id must be 200 characters or fewer.")
          .describe(
            "The id of the note to read, as returned by create_note or list_notes.",
          ),
      }),
      outputSchema: NoteSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      try {
        const note = await new NotesRepository(
          env.NOTES,
          currentIdentity(),
        ).get(id);
        if (!note) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `No note was found with id "${id}". Check the id with list_notes and try again.`,
              },
            ],
          };
        }

        return {
          structuredContent: note,
          content: [
            {
              type: "text",
              text: `Note "${note.title}" (${note.createdAt}): ${note.content}`,
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `The note "${id}" could not be read right now. Please try again.`,
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "delete_note",
    {
      title: "Delete note",
      description:
        "Permanently delete one of the signed-in user's saved account notes by its id. Use this only when the user explicitly asks to remove a note; check the id with list_notes first if you are unsure which note they mean.",
      inputSchema: z.object({
        id: z
          .string()
          .trim()
          .min(1, "Note id is required.")
          .max(200, "Note id must be 200 characters or fewer.")
          .describe(
            "The id of the note to delete, as returned by create_note or list_notes.",
          ),
      }),
      outputSchema: z.object({
        id: z.string().describe("The id of the note that was deleted."),
        deleted: z.boolean().describe("Whether the note was found and deleted."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async ({ id }) => {
      try {
        const note = await new NotesRepository(
          env.NOTES,
          currentIdentity(),
        ).delete(id);
        if (!note) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `No note was found with id "${id}", so nothing was deleted. Check the id with list_notes and try again.`,
              },
            ],
          };
        }

        onResourcesChanged();

        return {
          structuredContent: { id, deleted: true },
          content: [
            {
              type: "text",
              text: `Deleted note "${note.title}" (${id}).`,
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `The note "${id}" could not be deleted right now. Please try again.`,
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "list_company_members",
    {
      title: "List company members",
      description:
        "List the people in the signed-in user's company, with their role. This is an admin-only tool: members receive a forbidden error.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        organizationId: z.string().describe("The caller's company (tenant) id."),
        members: z.array(
          z.object({
            userId: z.string().describe("The member's user id."),
            name: z.string().describe("The member's display name."),
            email: z.string().describe("The member's email address."),
            role: z.string().describe("The member's role in the company."),
          }),
        ),
        count: z.number().int().describe("How many members are in this result."),
      }),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const identity = currentIdentity();

      if (!canListCompanyMembers(identity.role)) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: companyMembersForbiddenMessage,
            },
          ],
        };
      }

      try {
        const { results } = await env.DB.prepare(
          `SELECT m.userId AS userId, m.role AS role, u.name AS name, u.email AS email
           FROM member m
           LEFT JOIN "user" u ON u.id = m.userId
           WHERE m.organizationId = ?
           ORDER BY m.createdAt ASC
           LIMIT 100`,
        )
          .bind(identity.orgId)
          .all<{
            userId: string;
            role: string;
            name: string | null;
            email: string | null;
          }>();

        const members = results.map((member) => ({
          userId: member.userId,
          name: member.name ?? "",
          email: member.email ?? "",
          role: member.role,
        }));

        return {
          structuredContent: {
            organizationId: identity.orgId,
            members,
            count: members.length,
          },
          content: [
            {
              type: "text",
              text: `Company has ${members.length} member${
                members.length === 1 ? "" : "s"
              }: ${members
                .map((member) => `${member.name || member.email} (${member.role})`)
                .join(", ")}.`,
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "The company members could not be listed right now. Please try again.",
            },
          ],
        };
      }
    },
  );

  server.registerPrompt(
    "summarize_notes",
    {
      title: "Summarize notes",
      description:
        "Summarize the signed-in user's saved account notes, optionally only those that match a tag or phrase.",
      argsSchema: z.object({
        tag: z
          .string()
          .trim()
          .min(1, "Tag must not be empty.")
          .max(200, "Tag must be 200 characters or fewer.")
          .optional()
          .describe("Optional tag or word to limit which notes are summarized."),
      }),
    },
    ({ tag }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: tag
              ? `Summarize my saved account notes, focusing on notes tagged with or mentioning "${tag}". Use the list_notes tool with query "${tag}" to find them, read any relevant note with get_note or the note://{id} resource, then give a short summary of the key themes and next actions.`
              : "Summarize my saved account notes. Use the list_notes tool to find the latest notes, read any relevant note with get_note or the note://{id} resource, then give a short summary of the key themes and next actions.",
          },
        },
      ],
    }),
  );

  return server;
}

const handler = createMcpHandler(
  () => createServer(() => handler.notify.resourcesChanged()),
  { route: "/mcp" },
);

const mcpHandler = requireMcpAuth(
  auth,
  async (request, claims) => {
    const identity = await resolveIdentity(claims);

    if (!identity) {
      return new Response(
        JSON.stringify({
          error: "forbidden",
          error_description:
            "This account is not a member of a company. Ask an admin for an invitation.",
        }),
        {
          status: 403,
          headers: { "content-type": "application/json" },
        },
      );
    }

    const ctx = executionStore.getStore() ?? ({} as ExecutionContext);
    return identityStore.run(identity, () => handler(request, env, ctx));
  },
  { resource: `${env.BETTER_AUTH_URL.replace(/\/$/, "")}/mcp` },
);

function html(body: string): Response {
  return new Response(body, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(
    request: Request,
    _env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/auth")) {
      return auth.handler(request);
    }

    if (
      url.pathname === "/.well-known/oauth-protected-resource" ||
      url.pathname === "/.well-known/oauth-protected-resource/mcp" ||
      url.pathname === "/.well-known/oauth-authorization-server" ||
      url.pathname === "/.well-known/openid-configuration"
    ) {
      const proxyUrl = new URL(`/api/auth${url.pathname}`, url.origin);
      return auth.handler(
        new Request(proxyUrl, {
          method: request.method,
          headers: request.headers,
        }),
      );
    }

    if (url.pathname === "/sign-in") return html(signInPage);
    if (url.pathname === "/sign-up") return html(signUpPage);
    if (url.pathname === "/consent") return html(consentPage);
    if (url.pathname === "/") {
      return Response.redirect(new URL("/sign-in", url).toString(), 302);
    }

    if (url.pathname === "/mcp") {
      return executionStore.run(ctx, () => mcpHandler(request));
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
