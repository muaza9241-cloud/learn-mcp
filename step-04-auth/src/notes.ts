import { z } from "zod";
import type { Identity } from "./tenant";

export const NoteSchema = z.object({
  id: z.string().describe("Unique identifier for the note."),
  title: z.string().describe("Short title that summarizes the note."),
  content: z.string().describe("The full text of the note."),
  createdAt: z.string().describe("When the note was created, in ISO 8601 format."),
});

export type Note = z.infer<typeof NoteSchema>;

export interface NoteKeyValueStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(options: { prefix: string }): Promise<{ keys: Array<{ name: string }> }>;
}

export function notePrefix(identity: Identity): string {
  return `org:${identity.orgId}:user:${identity.userId}:note:`;
}

export function noteKey(identity: Identity, id: string): string {
  return `${notePrefix(identity)}${id}`;
}

export class NotesRepository {
  constructor(
    private readonly kv: NoteKeyValueStore,
    private readonly identity: Identity,
  ) {}

  async get(id: string): Promise<Note | null> {
    const raw = await this.kv.get(noteKey(this.identity, id));
    return raw ? this.parse(raw) : null;
  }

  async create(title: string, content: string): Promise<Note> {
    const note: Note = {
      id: crypto.randomUUID(),
      title,
      content,
      createdAt: new Date().toISOString(),
    };
    await this.kv.put(noteKey(this.identity, note.id), JSON.stringify(note));
    return note;
  }

  async delete(id: string): Promise<Note | null> {
    const note = await this.get(id);
    if (!note) return null;
    await this.kv.delete(noteKey(this.identity, id));
    return note;
  }

  async list(limit: number, query?: string): Promise<Note[]> {
    const listed = await this.kv.list({ prefix: notePrefix(this.identity) });
    const notes = (
      await Promise.all(
        listed.keys.map(async (key) => {
          const raw = await this.kv.get(key.name);
          return raw ? this.parse(raw) : null;
        }),
      )
    ).filter((note): note is Note => note !== null);

    const needle = query?.toLowerCase();
    const matched = needle
      ? notes.filter(
          (note) =>
            note.title.toLowerCase().includes(needle) ||
            note.content.toLowerCase().includes(needle),
        )
      : notes;

    return matched
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  private parse(raw: string): Note | null {
    try {
      const parsed = NoteSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
}
