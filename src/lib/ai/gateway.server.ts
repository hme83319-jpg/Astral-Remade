import { createOpenAI } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

const RUN = "X-Lovable-AIG-Run-ID";

export async function streamAstralChat(request: Request, messages: UIMessage[]) {
  const apiKey = process.env["LOVABLE_API_KEY"]!;
  let runId = request.headers.get(RUN)?.trim() || undefined;
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: async (input, init) => {
      const h = new Headers(init?.headers);
      if (runId && !h.has(RUN)) h.set(RUN, runId);
      const res = await fetch(input, { ...init, headers: h });
      runId ??= res.headers.get(RUN)?.trim() || undefined;
      return res;
    },
  });
  const result = streamText({
    model: provider.responses("openai/gpt-6.1-sol"),
    instructions: "You are Astral AI, a friendly, helpful assistant for students. Explain things clearly and keep answers safe and age-appropriate.",
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
    providerOptions: {
      openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] },
    },
  });
  const res = result.toUIMessageStreamResponse({ sendReasoning: true });
  if (runId) res.headers.set(RUN, runId);
  return res;
}
