import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

const NoteSchema = z.object({
  id: z.string().describe("Unique identifier for the note."),
  title: z.string().describe("Short title that summarizes the note."),
  content: z.string().describe("The full text of the note."),
  createdAt: z.string().describe("When the note was created, in ISO 8601 format."),
});

function createServer(env: Env) {
  const server = new McpServer({
    name: "learn-mcp-step-02",
    version: "1.0.0",
  });

  server.registerTool(
    "create_note",
    {
      title: "Create note",
      description:
        "Save a new account note for a Stockroom sales rep, such as a call summary or a follow-up reminder. Use this when the user wants to record something new; it returns the saved note with its id and creation time.",
      inputSchema: z.object({
        title: z
          .string()
          .trim()
          .min(1, "Title is required.")
          .max(200, "Title must be 200 characters or fewer.")
          .describe("Short title for the note, for example 'Call with Ali at Karachi Foods'."),
        content: z
          .string()
          .trim()
          .min(1, "Content is required.")
          .max(10_000, "Content must be 10,000 characters or fewer.")
          .describe("The full note text, such as what was discussed and what to do next."),
      }),
      outputSchema: NoteSchema,
    },
    async ({ title, content }) => {
      const note = {
        id: crypto.randomUUID(),
        title,
        content,
        createdAt: new Date().toISOString(),
      };

      try {
        await env.NOTES.put(note.id, JSON.stringify(note));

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
        "List saved account notes, newest first. Use this when the user wants to browse or recall their notes. Optionally filter by a word or phrase that appears in a note's title or content, and cap how many are returned.",
      inputSchema: z.object({
        limit: z
          .number()
          .int()
          .min(1, "Limit must be at least 1.")
          .max(50, "Limit must be 50 or fewer.")
          .optional()
          .describe("Maximum number of notes to return, from 1 to 50. Defaults to 10."),
        query: z
          .string()
          .trim()
          .min(1, "Query must not be empty.")
          .max(200, "Query must be 200 characters or fewer.")
          .optional()
          .describe("Only return notes whose title or content contains this word or phrase."),
      }),
      outputSchema: z.object({
        notes: z.array(NoteSchema).describe("The matching notes, newest first."),
        count: z.number().int().describe("How many notes are in this result."),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ limit, query }) => {
      try {
        const listed = await env.NOTES.list();
        const notes = (
          await Promise.all(
            listed.keys.map(async (key) => {
              const raw = await env.NOTES.get(key.name);
              return raw ? (JSON.parse(raw) as z.infer<typeof NoteSchema>) : null;
            }),
          )
        ).filter((note): note is z.infer<typeof NoteSchema> => note !== null);

        const needle = query?.toLowerCase();
        const matched = needle
          ? notes.filter(
              (note) =>
                note.title.toLowerCase().includes(needle) ||
                note.content.toLowerCase().includes(needle),
            )
          : notes;

        const result = matched
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, limit ?? 10);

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
        "Read one saved account note by its id. Use this when the user asks to open or see the full text of a specific note, such as after listing notes and choosing one.",
      inputSchema: z.object({
        id: z
          .string()
          .trim()
          .min(1, "Note id is required.")
          .max(200, "Note id must be 200 characters or fewer.")
          .describe("The id of the note to read, as returned by create_note or list_notes."),
      }),
      outputSchema: NoteSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      try {
        const raw = await env.NOTES.get(id);
        if (!raw) {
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

        const note = JSON.parse(raw) as z.infer<typeof NoteSchema>;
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
        "Permanently delete one saved account note by its id. Use this only when the user explicitly asks to remove a note; check the id with list_notes first if you are unsure which note they mean.",
      inputSchema: z.object({
        id: z
          .string()
          .trim()
          .min(1, "Note id is required.")
          .max(200, "Note id must be 200 characters or fewer.")
          .describe("The id of the note to delete, as returned by create_note or list_notes."),
      }),
      outputSchema: z.object({
        id: z.string().describe("The id of the note that was deleted."),
        deleted: z.boolean().describe("Whether the note was found and deleted."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async ({ id }) => {
      try {
        const raw = await env.NOTES.get(id);
        if (!raw) {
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

        const note = JSON.parse(raw) as z.infer<typeof NoteSchema>;
        await env.NOTES.delete(id);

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

  return server;
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // env is only available per request, so build the handler with the
    // request's KV binding in scope.
    const handler = createMcpHandler(() => createServer(env), { route: "/mcp" });
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
