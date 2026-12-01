import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { UIMessage } from "ai";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
        if (!token) return new Response("Sign in to use Astral AI", { status: 401 });
        const sb = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, { auth: { persistSession: false } });
        const { data, error } = await sb.auth.getUser(token);
        if (error || !data.user) return new Response("Sign in to use Astral AI", { status: 401 });
        const body = (await request.json().catch(() => null)) as { messages?: unknown } | null;
        if (!body || !Array.isArray(body.messages)) return new Response("Bad request", { status: 400 });
        const messages = (body.messages as UIMessage[])
          .filter((m) => m && (m.role === "user" || m.role === "assistant") && Array.isArray(m.parts))
          .map((m) => ({ ...m, parts: m.parts.filter((p) => p.type === "text" || p.type === "file") }));
        const { streamAstralChat } = await import("@/lib/ai/gateway.server");
        return streamAstralChat(request, messages.slice(-30));
      },
    },
  },
});
