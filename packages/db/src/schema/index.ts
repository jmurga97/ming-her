import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// One row per final caller turn. A retried request for the same turn replaces the row.
export const turns = sqliteTable(
  "turns",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    conversationId: text("conversation_id").notNull(),
    turnIndex: integer("turn_index").notNull(),
    utterance: text("utterance").notNull(),
    // The agent's line just before `utterance`, as ElevenLabs sent it; turn 1 gets the First message.
    receptionistLastSaid: text("receptionist_last_said"),
    intent: text("intent"),
    intentConfidence: real("intent_confidence"),
    department: text("department"),
    departmentConfidence: real("department_confidence"),
    injection: real("injection"),
    frustration: real("frustration"),
    outcome: text("outcome").notNull(),
    action: text("action"),
    reply: text("reply").notNull(),
    jevMs: integer("jev_ms"),
    totalMs: integer("total_ms").notNull(),
    inputTokens: integer("input_tokens"),
    jevAnswers: text("jev_answers", { mode: "json" }),
    error: text("error"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch('subsec') * 1000)`),
  },
  (table) => [uniqueIndex("turns_conversation_turn").on(table.conversationId, table.turnIndex)],
);

// Turns per inspector entry and per action, so the inspector does not scan turns. The triggers in migration 0004 fill
// both. Drizzle does not know those triggers: a migration that rebuilds turns must create them again, and nothing here
// follows a deleted turn or a changed conversation_id: then empty both tables and repeat the last two statements of 0004.
// `id` is the router's conversationKey; action "" stands for null.
export const conversationTotals = sqliteTable(
  "conversation_totals",
  {
    id: text("id").primaryKey(),
    turns: integer("turns").notNull(),
    lastAt: integer("last_at").notNull(),
  },
  (table) => [index("conversation_totals_last").on(table.lastAt)],
);

export const actionTotals = sqliteTable("action_totals", {
  action: text("action").primaryKey(),
  turns: integer("turns").notNull(),
});

export * from "./voice";
