import { describe, expect, it } from "vitest";
import {
  NotesRepository,
  noteKey,
  notePrefix,
  type NoteKeyValueStore,
} from "./notes";
import {
  canListCompanyMembers,
  companyMembersForbiddenMessage,
  type Identity,
} from "./tenant";

class MemoryKv implements NoteKeyValueStore {
  private readonly values = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async put(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.values.delete(key);
  }

  async list(options: { prefix: string }): Promise<{ keys: Array<{ name: string }> }> {
    const keys = [...this.values.keys()]
      .filter((key) => key.startsWith(options.prefix))
      .sort()
      .map((name) => ({ name }));
    return { keys };
  }
}

const alice: Identity = {
  userId: "user_alice",
  orgId: "org_acme",
  role: "member",
};

const bob: Identity = {
  userId: "user_bob",
  orgId: "org_acme",
  role: "member",
};

const aliceAtGlobex: Identity = {
  userId: "user_alice",
  orgId: "org_globex",
  role: "admin",
};

describe("note keys are scoped by company and user", () => {
  it("builds keys in the org:<orgId>:user:<userId>:note:<noteId> format", () => {
    expect(notePrefix(alice)).toBe("org:org_acme:user:user_alice:note:");
    expect(noteKey(alice, "note-1")).toBe(
      "org:org_acme:user:user_alice:note:note-1",
    );
  });

  it("does not let another user in the same company read or list a note", async () => {
    const kv = new MemoryKv();
    const note = await new NotesRepository(kv, alice).create(
      "Call with Ali",
      "Reorder before Friday.",
    );

    expect(await new NotesRepository(kv, alice).get(note.id)).toEqual(note);
    expect(await new NotesRepository(kv, bob).get(note.id)).toBeNull();
    expect(await new NotesRepository(kv, bob).list(50)).toEqual([]);
    expect(
      (await new NotesRepository(kv, alice).list(50)).map((item) => item.id),
    ).toEqual([note.id]);
  });

  it("does not let the same user id read a note from another company", async () => {
    const kv = new MemoryKv();
    const note = await new NotesRepository(kv, alice).create(
      "Private",
      "Acme only.",
    );

    expect(await new NotesRepository(kv, aliceAtGlobex).get(note.id)).toBeNull();
    expect(await new NotesRepository(kv, aliceAtGlobex).list(50)).toEqual([]);
  });
});

describe("list_company_members role enforcement", () => {
  it("blocks members", () => {
    expect(canListCompanyMembers("member")).toBe(false);
    expect(companyMembersForbiddenMessage).toContain("403");
  });

  it("allows admins", () => {
    expect(canListCompanyMembers("admin")).toBe(true);
  });

  it("treats owners as admins", () => {
    expect(canListCompanyMembers("owner")).toBe(true);
  });
});
