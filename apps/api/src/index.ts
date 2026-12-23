import { createDb } from "@ming-her/db/client";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";

import { handleChatCompletions } from "./agent/chat-completions";
import { appRouter } from "./trpc/router";
import { askBrain, quickAnswer } from "./voice/brain";
import { handleVoice } from "./voice/http";
import { judgeSupervisor, judgeVoice, selectLine } from "./voice/models";

import type { BrainEnv } from "./voice/brain";

type VoiceEnv = Env & BrainEnv & Parameters<typeof selectLine>[0];

const worker = {
  // eslint-disable-next-line max-params -- Workers fetch handler signature.
  fetch(request: Request, env: VoiceEnv, ctx: ExecutionContext): Promise<Response> | Response {
    const pathname = new URL(request.url).pathname;
    if (pathname.startsWith("/voice/")) {
      // The tunnel to ElevenLabs exposes the whole Worker, and staff calls hold company data.
      if (env.VOICE_SECRET && request.headers.get("authorization") !== `Bearer ${env.VOICE_SECRET}`)
        return Response.json({ error: "No autorizado" }, { status: 401 });
      return handleVoice(request, {
        db: createDb(env.DB),
        judge: (input) => judgeVoice(env, input),
        judgeSupervisor: (input) => judgeSupervisor(env, input),
        react: (input) => selectLine(env, input),
        quickAnswer: (input) => quickAnswer(env, input),
        askBrain: (input) => askBrain(env, input),
      });
    }
    // ElevenLabs appends the path to the Server URL, with or without `/v1`.
    if (pathname.endsWith("/chat/completions")) return handleChatCompletions({ request, env, ctx });
    if (pathname !== "/trpc" && !pathname.startsWith("/trpc/")) {
      return new Response("Not found", { status: 404 });
    }
    return fetchRequestHandler({
      endpoint: "/trpc",
      req: request,
      router: appRouter,
      createContext: () => ({ db: createDb(env.DB) }),
    });
  },
} satisfies ExportedHandler<Env>;

export default worker;
