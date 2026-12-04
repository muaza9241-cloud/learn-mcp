# Tool design comparison: bad vs. good

This compares two versions of the same tool, `create_note`. The first is deliberately badly designed; the second is the one we ship. The model never reads our code, so its only evidence for choosing and calling a tool is the tool's name, description, schema and annotations.

## Bad design

```ts
server.registerTool(
  "do",
  {
    inputSchema: z.object({
      data: z.any(),
    }),
  },
  async ({ data }) => {
    await env.NOTES.put("latest", JSON.stringify(data));
    return { content: [{ type: "text", text: "ok" }] };
  },
);
```

Problems:

- **Vague name.** `do` says nothing about what the tool does. A client that searches tools for words from the user's request ("save a note", "record a call") will not match it, so the model may never even see this tool.
- **No description.** The model has no sentence telling it when to use the tool or what it returns. It guesses, and often guesses wrong.
- **Loose schema.** `z.any()` accepts anything, so the model can send a number, a partial object or the wrong field names and still get a success. Bad calls are not caught until the data is already stored.
- **No meaning in the result.** `"ok"` does not confirm what was saved or give an id the model can use in a later call.
- **Wrong storage key.** Every note overwrites the same `latest` key, so earlier notes silently disappear.

## Good design

```ts
server.registerTool(
  "create_note",
  {
    title: "Create note",
    description:
      "Save a new account note for a Stockroom sales rep, such as a call summary or a follow-up reminder. Use this when the user wants to record something new; it returns the saved note with its id and creation time.",
    inputSchema: z.object({
      title: z.string().trim().min(1).max(200).describe("Short title for the note."),
      content: z.string().trim().min(1).max(10_000).describe("The full note text."),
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
    await env.NOTES.put(note.id, JSON.stringify(note));
    return {
      structuredContent: note,
      content: [{ type: "text", text: `Saved note "${note.title}" with id ${note.id}.` }],
    };
  },
);
```

Why the good version is called reliably:

- **The name uses the user's words.** `create_note` matches requests like "create a note", so connector search surfaces it to the model.
- **The description says when and why.** It names the object (an account note), the trigger (recording something new) and the result (the saved note with its id), so the model can tell it apart from `list_notes` or `get_note`.
- **The schema is a guardrail.** Required, length-limited strings reject empty or oversized input with a clear message before anything is written, and the field descriptions tell the model exactly what to put in each one.
- **The output is useful.** Structured content gives the model the new `id` to pass to `get_note` or `delete_note`, and the short text summary confirms what happened.
- **Each note gets its own key.** Using the generated id means notes never overwrite each other.
