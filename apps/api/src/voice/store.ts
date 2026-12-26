import { voiceCalls, voiceEvents, voiceSettings } from "@ming-her/db/schema";
import { and, asc, count, desc, eq, getTableColumns, inArray, ne, sql } from "drizzle-orm";

import { CLINIC_MIN, SUPERVISOR_MIN } from "./models";
import { MIN_CONSULT_CONFIDENCE, VoiceError } from "./policy";
import { initialSettings, insuranceFile, scenarios } from "./scenarios";
import { MAX_INJECTION, MIN_INTENT_CONFIDENCE } from "../agent/policy";

import type { CallDetail, Dashboard, Settings, StoredCall, VoiceCall, VoiceEvent } from "./contracts";
import type { Change } from "./policy";
import type { DrizzleDb } from "@ming-her/db/client";

function settingsQuery(db: DrizzleDb) {
  return db.select().from(voiceSettings).where(eq(voiceSettings.id, 1));
}

function toSettings(row: typeof voiceSettings.$inferSelect | undefined): Settings {
  return row ? { scenario: row.scenario, reactorPrompt: row.reactorPrompt } : initialSettings;
}

export async function settings(db: DrizzleDb): Promise<Settings> {
  return toSettings(await settingsQuery(db).get());
}

export async function saveSettings(db: DrizzleDb, value: Settings) {
  await db
    .insert(voiceSettings)
    .values({ id: 1, ...value })
    .onConflictDoUpdate({ target: voiceSettings.id, set: value });
  return { settings: value };
}

function summary({ caseFile: _caseFile, reactorPrompt: _prompt, ...call }: StoredCall): VoiceCall {
  return call;
}

function visibleEvent({ requestKey: _key, callId: _callId, ...event }: typeof voiceEvents.$inferSelect): VoiceEvent {
  return event;
}

// Every change to a call stores one event in the same transaction, so the last event and the settings version the panel.
// SQLite gives each new event the highest rowid plus one: finding the last one reads one row and needs no index.
// The date tells a new event from a deleted one whose rowid it reuses.
async function dashboardVersion(config: Settings, last: { row: number; createdAt: number } | undefined) {
  const text = JSON.stringify([config.scenario, config.reactorPrompt, last?.row, last?.createdAt]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Null while the panel is still at version `since`. Only a tab that sends `since` receives the version.
export async function dashboard(db: DrizzleDb, since: string | null): Promise<Dashboard | null> {
  const rowid = sql<number>`rowid`;
  // Read before the data: a change stored in between is sent again by the next poll instead of being missed.
  const [saved, last] = await db.batch([
    settingsQuery(db),
    db.select({ row: rowid, createdAt: voiceEvents.createdAt }).from(voiceEvents).orderBy(desc(rowid)).limit(1),
  ]);
  const config = toSettings(saved[0]);
  const version = since === null ? undefined : await dashboardVersion(config, last[0]);
  if (version !== undefined && version === since) return null;
  const [calls, counts] = await Promise.all([
    db.select().from(voiceCalls).orderBy(desc(voiceCalls.updatedAt)).limit(50),
    db
      .select({ kind: voiceEvents.kind, count: count() })
      .from(voiceEvents)
      .groupBy(voiceEvents.kind)
      .orderBy(asc(voiceEvents.kind)),
  ]);
  return { settings: config, calls: calls.map((row) => summary(row)), counts, version };
}

export async function findCall(db: DrizzleDb, id: string): Promise<StoredCall> {
  const call = await db.select().from(voiceCalls).where(eq(voiceCalls.id, id)).get();
  if (!call) throw new VoiceError("Llamada desconocida", 404);
  return call;
}

// Null when the call is still at revision `since`: every change raises it. The join skips the events in that case.
// eslint-disable-next-line max-params -- Same shape as the other readers plus the revision the tab has.
export async function callDetail(db: DrizzleDb, id: string, since: number): Promise<CallDetail | null> {
  const changed = and(eq(voiceCalls.id, id), ne(voiceCalls.revision, since));
  const [calls, events] = await db.batch([
    db.select().from(voiceCalls).where(eq(voiceCalls.id, id)),
    db
      .select(getTableColumns(voiceEvents))
      .from(voiceCalls)
      .innerJoin(voiceEvents, eq(voiceEvents.callId, voiceCalls.id))
      .where(changed)
      .orderBy(asc(voiceEvents.revision)),
  ]);
  const call = calls[0];
  if (!call) throw new VoiceError("Llamada desconocida", 404);
  if (call.revision === since) return null;
  return {
    call: summary(call),
    caseFile: call.caseFile,
    reviewRequestId: events.findLast((event) => event.kind === "consult_requested")?.eventId ?? null,
    events: events.map((row) => visibleEvent(row)),
    thresholds: {
      injection: MAX_INJECTION,
      action: MIN_INTENT_CONFIDENCE.transfer,
      consult: MIN_CONSULT_CONFIDENCE,
      goodbye: MIN_INTENT_CONFIDENCE.end_call,
      info: MIN_INTENT_CONFIDENCE.info,
      note: MIN_INTENT_CONFIDENCE.leave_message,
      clinic: CLINIC_MIN,
      supervisor: SUPERVISOR_MIN,
    },
  };
}

// eslint-disable-next-line max-params -- Same shape as the other readers plus the kinds to look for.
export function latestEvent(db: DrizzleDb, id: string, kinds: string[]) {
  return db
    .select()
    .from(voiceEvents)
    .where(and(eq(voiceEvents.callId, id), inArray(voiceEvents.kind, kinds)))
    .orderBy(desc(voiceEvents.revision))
    .limit(1)
    .get();
}

export async function recentEvents(db: DrizzleDb, id: string) {
  const events = await db
    .select()
    .from(voiceEvents)
    .where(eq(voiceEvents.callId, id))
    .orderBy(desc(voiceEvents.revision))
    .limit(8);
  return events.toReversed().map((row) => visibleEvent(row));
}

export class RevisionConflict extends VoiceError {
  constructor() {
    super("Otro evento actualizó esta llamada. Reintente el evento.", 409);
  }
}

type EventKey = { id: string; eventId: string; requestKey: string };

export async function replay(db: DrizzleDb, key: EventKey) {
  const previous = await db
    .select()
    .from(voiceEvents)
    .where(and(eq(voiceEvents.callId, key.id), eq(voiceEvents.eventId, key.eventId)))
    .get();
  if (!previous) return null;
  if (previous.requestKey !== key.requestKey) throw new VoiceError("El identificador ya pertenece a otro evento", 409);
  return { call: summary(await findCall(db, key.id)), command: previous.command };
}

type NewCall = { id: string; scenario?: Settings["scenario"]; stt?: string };

export async function openCall(db: DrizzleDb, { id, scenario, stt }: NewCall) {
  const key = { id, eventId: "$open", requestKey: JSON.stringify({ scenario }) };
  const config = await settings(db);
  const selected = scenario ?? config.scenario;
  const template = scenarios[selected];
  const now = Date.now();
  const call: StoredCall = {
    id,
    scenario: selected,
    caseFile: selected === "insurance" ? insuranceFile : null,
    reactorPrompt: config.reactorPrompt,
    policyVersion: template.version,
    revision: 0,
    status: "active",
    createdAt: now,
    updatedAt: now,
    lastReply: template.greeting,
    reviewDecision: null,
    reviewNote: null,
  };
  const command = { type: "speak" as const, text: template.greeting };
  try {
    await db.batch([
      db.insert(voiceCalls).values(call),
      db.insert(voiceEvents).values({
        callId: id,
        eventId: key.eventId,
        requestKey: key.requestKey,
        revision: 0,
        actor: "agent",
        kind: "opened",
        text: template.greeting,
        details: { policyVersion: template.version, stt },
        command,
        createdAt: now,
      }),
    ]);
  } catch (error) {
    // A retried open lands here: the primary key rejects it and the first answer is replayed.
    const raced = await replay(db, key);
    if (raced) return raced;
    throw error;
  }
  return { call: summary(call), command };
}

export async function commitChange(db: DrizzleDb, input: { call: StoredCall; key: EventKey; change: Change }) {
  const { call, key, change } = input;
  const updated: StoredCall = {
    ...call,
    status: change.status,
    revision: call.revision + 1,
    updatedAt: Date.now(),
    reviewDecision: change.reviewDecision ?? call.reviewDecision,
    reviewNote: change.reviewNote ?? call.reviewNote,
    lastReply: change.command.text || call.lastReply,
  };
  try {
    // The unique (call_id, revision) slot serializes concurrent decisions. D1 rolls back both writes on conflict.
    await db.batch([
      db.insert(voiceEvents).values({
        callId: call.id,
        eventId: key.eventId,
        requestKey: key.requestKey,
        revision: updated.revision,
        actor: change.actor,
        kind: change.kind,
        text: change.text,
        details: change.details ?? {},
        command: change.command,
        createdAt: updated.updatedAt,
      }),
      db
        .update(voiceCalls)
        .set({
          status: updated.status,
          revision: updated.revision,
          updatedAt: updated.updatedAt,
          reviewDecision: updated.reviewDecision,
          reviewNote: updated.reviewNote,
          lastReply: updated.lastReply,
        })
        .where(eq(voiceCalls.id, call.id)),
    ]);
  } catch (error) {
    const raced = await replay(db, key);
    if (raced) return raced;
    const current = await findCall(db, call.id);
    if (current.revision !== call.revision) throw new RevisionConflict();
    throw error;
  }
  return { call: summary(updated), command: change.command };
}
