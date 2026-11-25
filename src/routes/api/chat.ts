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
        const { messages } = (await request.json()) as { messages: UIMessage[] };
        const { streamAstralChat } = await import("@/lib/ai/gateway.server");
        return streamAstralChat(request, messages.slice(-30));
      },
    },
  },
});
