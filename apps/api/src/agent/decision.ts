import { queryJev } from "./jev";

// `jev` calls TypeSafe. The rest are Cloudflare's Clef family, which takes the same questions.
export type DecisionEnv = { AI?: Ai; JEV_API_KEY?: string; DECISION_MODEL?: string };
type Query = Parameters<typeof queryJev>[1];

export function decisionModel(env: DecisionEnv): string {
  return env.DECISION_MODEL || "jev";
}

export async function queryDecision(env: DecisionEnv, query: Query): ReturnType<typeof queryJev> {
  const model = decisionModel(env);
  if (model === "jev") return queryJev(env.JEV_API_KEY ?? "", query);
  if (!env.AI) throw new Error(`${model} needs the AI binding`);
  const { state, questions, signal } = query;
  // The generated types do not list these models yet.
  const ai = env.AI as unknown as { run: (id: string, input: object) => ReturnType<typeof queryJev> };
  // The binding cannot take the signal in local development, so the deadline is kept here.
  const deadline = new Promise<never>((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new Error(`${model} took too long`)), { once: true });
  });
  return Promise.race([ai.run(`@cf/cloudflare/${model}`, { model, state, questions }), deadline]);
}
