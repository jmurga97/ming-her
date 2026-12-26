import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const scenarios = ["insurance", "receptionist", "clinic", "staff"] as const;
const statuses = [
  "active",
  "consulting",
  "held",
  "reviewing",
  "approved",
  "declined",
  "resolved",
  "looking_up",
  "transferring",
  "transferred",
  "ending",
  "ended",
  "failed",
] as const;

export interface InsuranceFile {
  customer: string;
  policy: string;
  product: string;
  receipt: string;
  amount: string;
  paidAt: string;
  evidence: string;
  rule: string;
  etaMinutes: number;
}

export const voiceSettings = sqliteTable("voice_settings", {
  id: integer("id").primaryKey(),
  scenario: text("scenario", { enum: scenarios }).notNull(),
  reactorPrompt: text("reactor_prompt").notNull(),
});

export const voiceCalls = sqliteTable(
  "voice_calls",
  {
    id: text("id").primaryKey(),
    scenario: text("scenario", { enum: scenarios }).notNull(),
    policyVersion: text("policy_version").notNull(),
    reactorPrompt: text("reactor_prompt").notNull(),
    caseFile: text("case_file", { mode: "json" }).$type<InsuranceFile>(),
    status: text("status", { enum: statuses }).notNull(),
    revision: integer("revision").notNull(),
    lastReply: text("last_reply").notNull(),
    reviewDecision: text("review_decision", { enum: ["approved", "declined"] }),
    reviewNote: text("review_note"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("voice_calls_updated").on(table.updatedAt)],
);

export interface VoiceCommand {
  type: "speak" | "consult" | "lookup" | "transfer" | "end" | "none";
  text: string;
  brief?: string;
  destination?: "sales" | "operator";
}

export const voiceEvents = sqliteTable(
  "voice_events",
  {
    callId: text("call_id")
      .notNull()
      .references(() => voiceCalls.id),
    eventId: text("event_id").notNull(),
    revision: integer("revision").notNull(),
    requestKey: text("request_key").notNull(),
    actor: text("actor", { enum: ["caller", "agent", "supervisor", "operator", "pbx"] }).notNull(),
    kind: text("kind").notNull(),
    text: text("text").notNull(),
    details: text("details", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    command: text("command", { mode: "json" }).$type<VoiceCommand>().notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.callId, table.eventId] }),
    uniqueIndex("voice_events_revision").on(table.callId, table.revision),
  ],
);

// Events per kind, so the dashboard does not scan voice_events. The insert trigger in migration 0003 fills it.
// Drizzle does not know that trigger: a migration that rebuilds voice_events must create it again.
// Keep triggers on one line, with an uppercase BEGIN and no CASE: remote D1 has rejected others as "incomplete input".
export const voiceEventCounts = sqliteTable("voice_event_counts", {
  kind: text("kind").primaryKey(),
  count: integer("count").notNull(),
});
