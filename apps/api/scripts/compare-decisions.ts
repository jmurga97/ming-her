// Compare decision models on the same labelled turns, through the real questions and thresholds.
// Usage: bun run compare [jev clef clef-flash clef-2 ...]. Calls paid providers: Workers AI and TypeSafe.
// It runs on Node because remote bindings do not work under Bun.
import { readFile } from "node:fs/promises";

import { getPlatformProxy } from "wrangler";

import { judgeSupervisor, judgeVoice } from "../src/voice/models";

import type { StoredCall, VoiceEvent } from "../src/voice/contracts";
import type { DecisionEnv } from "../src/agent/decision";

type Expected = Record<string, string | boolean>;
type Case = { on: string; before?: string; said?: string; text: string; expect: Expected };

const cases = JSON.parse(await readFile("scripts/decision-cases.json", "utf8")) as Case[];
const chosen = process.argv.slice(2);
const models = chosen.length > 0 ? chosen : ["jev", "clef-flash", "clef", "clef-2"];
const platform = await getPlatformProxy<DecisionEnv>({ configPath: "wrangler.jsonc", persist: false });

function turn(env: DecisionEnv, { on, before = "", said = "", text }: Case): Promise<object> {
  if (on === "supervisor") return judgeSupervisor(env, { text, proposed: before === "leído" });
  const call = { scenario: on, reviewDecision: null } as StoredCall;
  const history = [{ actor: "caller", text: said, command: { type: "speak", text: before }, details: {} }];
  return judgeVoice(env, {
    call,
    text,
    delivery: "played",
    history: before ? (history as unknown as VoiceEvent[]) : [],
  });
}

// `injection` is compared as the policy does: over its limit or not.
function differences(result: Record<string, unknown>, expect: Expected): string[] {
  return Object.entries(expect).flatMap(([key, wanted]) => {
    const value = key === "injection" ? Number(result.injection) >= 0.5 : result[key];
    return value === wanted ? [] : [`${key}: ${String(value)}, esperado ${String(wanted)}`];
  });
}

const at = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];

try {
  // Models run side by side. Each one takes its turns in order, so its times stay comparable.
  const measure = async (model: string) => {
    const env = { ...platform.env, DECISION_MODEL: model };
    const times: number[] = [];
    const lines: string[] = [];
    const byGroup: Record<string, [number, number]> = {};
    for (const item of cases) {
      const start = performance.now();
      const result = await turn(env, item).catch((error: unknown) => ({ error: String(error) }));
      times.push(performance.now() - start);
      const failed = "error" in result ? [String(result.error)] : differences({ ...result }, item.expect);
      const group = (byGroup[item.on] ??= [0, 0]);
      group[1] += 1;
      if (failed.length === 0) group[0] += 1;
      else
        lines.push(
          `  ✗ [${item.on}] «${item.text}» → ${failed.join("; ")}${"confidence" in result ? ` (${Number(result.confidence).toFixed(2)})` : ""}`,
        );
    }
    times.sort((a, b) => a - b);
    console.log(`\n${model}\n${lines.join("\n")}`);
    return {
      model,
      aciertos: `${cases.length - lines.length}/${cases.length}`,
      ...Object.fromEntries(Object.entries(byGroup).map(([key, [hit, all]]) => [key, `${hit}/${all}`])),
      "p50 ms": Math.round(at(times, 0.5)),
      "p95 ms": Math.round(at(times, 0.95)),
    };
  };
  const summary = await Promise.all(models.map((model) => measure(model)));
  console.table(summary);
} finally {
  await platform.dispose();
}
