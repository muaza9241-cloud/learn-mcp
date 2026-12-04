import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

function createServer() {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "1.0.0",
  });

  server.registerTool(
    "greet",
    {
      description: "Return a friendly greeting for a person by name.",
      inputSchema: z.object({
        name: z.string().min(1).describe("The name of the person to greet."),
      }),
    },
    async ({ name }) => ({
      content: [
        { type: "text", text: `Hello, ${name}! Welcome to Stockroom's MCP server.` },
      ],
    }),
  );

  server.registerTool(
    "get_time",
    {
      description:
        "Return the current date and time, optionally in a specific IANA time zone (for example, 'Asia/Kolkata'). Defaults to UTC.",
      inputSchema: z.object({
        timezone: z
          .string()
          .optional()
          .describe(
            "IANA time zone name, such as 'America/New_York'. Defaults to UTC.",
          ),
      }),
    },
    async ({ timezone }) => {
      const zone = timezone ?? "UTC";
      try {
        const formatted = new Intl.DateTimeFormat("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "numeric",
          second: "numeric",
          timeZone: zone,
          timeZoneName: "short",
        }).format(new Date());
        return { content: [{ type: "text", text: formatted }] };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Unknown time zone "${zone}". Use an IANA name such as "America/New_York".`,
            },
          ],
        };
      }
    },
  );

  return server;
}

// The handler is built once; it builds a fresh McpServer for each request.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
