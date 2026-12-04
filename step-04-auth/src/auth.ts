import { betterAuth } from "better-auth";
import { jwt, organization } from "better-auth/plugins";
import { cimd, type CimdOptions } from "@better-auth/cimd";
import { mcp } from "@better-auth/mcp";
import { env } from "cloudflare:workers";

const baseURL = env.BETTER_AUTH_URL.replace(/\/$/, "");

const fetchClientMetadataResource: CimdOptions["fetchClientMetadataResource"] =
  async (url, init) => {
    const response = await fetch(url, { ...init, redirect: "manual" });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      throw new Error(
        `Refusing to follow a CIMD redirect (HTTP ${response.status}) for ${url}.`,
      );
    }
    return response;
  };

async function createPersonalCompany(user: {
  id: string;
  name: string;
  email: string;
}) {
  const orgId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const displayName = user.name.trim() || user.email;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO organization (id, name, slug, createdAt) VALUES (?, ?, ?, ?)`,
    ).bind(orgId, `${displayName}'s company`, `personal-${orgId}`, createdAt),
    env.DB.prepare(
      `INSERT INTO member (id, organizationId, userId, role, createdAt) VALUES (?, ?, ?, ?, ?)`,
    ).bind(crypto.randomUUID(), orgId, user.id, "admin", createdAt),
  ]);
}

export const auth = betterAuth({
  baseURL,
  secret: env.BETTER_AUTH_SECRET,
  database: env.DB,
  emailAndPassword: {
    enabled: true,
  },
  disabledPaths: ["/token"],
  plugins: [
    organization(),
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      loginPage: "/sign-in",
      consentPage: "/consent",
      resource: `${baseURL}/mcp`,
    }),
    cimd({
      fetchClientMetadataResource,
      metadataProfile: "mcp-2026-07-28",
    }),
  ],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await createPersonalCompany(user);
        },
      },
    },
  },
});
