// Check the inspector's totals against a real GROUP BY, on a disposable local D1: bun apps/api/scripts/check-inspector.ts
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

import { createDb } from "@ming-her/db/client";
import { turns } from "@ming-her/db/schema";
import { getPlatformProxy } from "wrangler";

import { appRouter } from "../src/trpc/router";

const platform = await getPlatformProxy<Env>({ configPath: "wrangler.jsonc", persist: false, remoteBindings: false });
const db = createDb(platform.env.DB);
const addTurn = (id: string, turnIndex: number, action: string | null, createdAt: number) =>
  platform.env.DB.prepare(
    "INSERT INTO turns (conversation_id, turn_index, utterance, outcome, action, reply, total_ms, created_at) VALUES (?, ?, '', '', ?, '', 1, ?) ON CONFLICT DO UPDATE SET action = excluded.action, created_at = excluded.created_at",
  ).bind(id, turnIndex, action, createdAt);
// Turns stored before each of these statements of migration 0004: its first table, and its two backfills.
const duringTotals = [
  [0, "earlier", 1, "lost", 5],
  [0, "scenarios-1-a", 1, null, 5],
  [6, "earlier", 2, "lost", 6],
  [6, "earlier", 1, "transfer", 4],
  [6, "earlier", 2, "transfer", 3],
  [7, "scenarios-1-b", 1, "end_call", 7],
] as const;

try {
  // The inspector's totals must match a real GROUP BY, and each entry must list its own turns and no others.
  const entry = `CASE WHEN conversation_id LIKE 'scenarios-%-%'
    THEN substr(conversation_id, 1, 9 + instr(substr(conversation_id, 11), '-')) ELSE conversation_id END`;
  const rowsOf = async (query: string, ...values: string[]) =>
    (
      await platform.env.DB.prepare(query)
        .bind(...values)
        .all()
    ).results;
  const inspector = appRouter.createCaller({ db }).live;
  const sameAsTurns = async (ids: string[]) => {
    const totals = await rowsOf(
      `SELECT ${entry} AS id, COUNT(*) AS turns, max(created_at) AS lastAt FROM turns GROUP BY 1 ORDER BY 3 DESC, 1 DESC LIMIT 30`,
    );
    const actions = await rowsOf("SELECT action, COUNT(*) AS turns FROM turns GROUP BY action ORDER BY 2 DESC, 1 DESC");
    for (const conversationId of [undefined, ...ids]) {
      const shown = await inspector({ conversationId });
      const own = await rowsOf(
        `SELECT id FROM turns WHERE ${entry} = ? ORDER BY turn_index, id`,
        conversationId ?? String(totals[0]?.id),
      );
      const listed = shown?.conversations.map(({ id, turns: total, lastAt }) => ({ id, turns: total, lastAt }));
      assert.deepEqual(listed, totals, "Los totales por conversación no coinciden con los turnos");
      assert.deepEqual(shown?.actionCounts, actions, "Los totales por acción no coinciden con los turnos");
      assert.deepEqual(
        shown?.turns.map(({ id }) => ({ id })),
        own,
        `${conversationId} muestra otros turnos`,
      );
    }
  };
  const migrations = new URL("../migrations/", import.meta.url);
  const files = (await readdir(migrations)).filter((name) => name.endsWith(".sql"));
  for (const file of files.toSorted()) {
    const statements = (await readFile(new URL(file, migrations), "utf8")).split("--> statement-breakpoint");
    for (const [index, statement] of statements.entries()) {
      if (file.startsWith("0004"))
        for (const [at, id, turnIndex, action, createdAt] of duringTotals)
          if (at === index) await addTurn(id, turnIndex, action, createdAt).run();
      // A Worker deployed before 0004 counts the turns.
      if (file.startsWith("0004") && index === 0) await sameAsTurns(["earlier", "scenarios-1"]);
      await platform.env.DB.prepare(statement.trim()).run();
    }
  }
  await sameAsTurns(["earlier", "scenarios-1"]);
  await addTurn("later", 1, "lost", 8).run();
  await sameAsTurns(["later"]);
  const oddIds =
    "conv conv-1 conv. conv.1 conv- conv_ con% ñ ñ-1 ñ. scenarios scenarios- scenarios-- scenarios--x scenarios-ñ_% scenarios-ñ_%-1 scenarios-ñ_%-😀 scenarios-ñ_%.1-a scenarios-1 scenarios-1-c-d scenarios-10-a Scenarios-1-a SCENARIOS-1".split(
      " ",
    );
  const actionNames = [null, "transfer", "end_call", "send_email"];
  for (const round of [0, 1, 2]) {
    // The same turns again: other actions, and dates that move forwards and backwards.
    await platform.env.DB.batch(
      oddIds.flatMap((id, index) =>
        [1, 2, 3].map((turnIndex) =>
          addTurn(id, turnIndex, actionNames[(index + turnIndex * round) % 4] ?? null, (index * 7 + round * 11) % 13),
        ),
      ),
    );
    await sameAsTurns([...oddIds, "scenarios-ñ_%", "scenarios-1", "scenarios-10", "Scenarios-1", "nobody"]);
  }
  // What the Worker writes: the retry replaces the row and keeps its date.
  const said = { conversationId: "conv-1", turnIndex: 9, utterance: "", outcome: "", reply: "", totalMs: 1 };
  for (const action of ["transfer", "transfer", null, "new"])
    await db
      .insert(turns)
      .values({ ...said, action })
      .onConflictDoUpdate({ target: [turns.conversationId, turns.turnIndex], set: { ...said, action } });
  await sameAsTurns(["conv-1"]);
  console.log("Inspector: totals match the turns OK");
} finally {
  await platform.dispose();
}
