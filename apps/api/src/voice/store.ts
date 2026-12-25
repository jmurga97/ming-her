import { voiceCalls, voiceEvents, voiceSettings } from "@ming-her/db/schema";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";

import { CLINIC_MIN, SUPERVISOR_MIN } from "./models";
import { MIN_CONSULT_CONFIDENCE, VoiceError } from "./policy";
import { initialSettings, insuranceFile, scenarios } from "./scenarios";
import { MAX_INJECTION, MIN_INTENT_CONFIDENCE } from "../agent/policy";

import type { CallDetail, Dashboard, Settings, StoredCall, VoiceCall, VoiceEvent } from "./contracts";
import type { Change } from "./policy";
import type { DrizzleDb } from "@ming-her/db/client";

export async function settings(db: DrizzleDb): Promise<Settings> {
  const row = await db.select().from(voiceSettings).where(eq(voiceSettings.id, 1)).get();
  return row ? { scenario: row.scenario, reactorPrompt: row.reactorPrompt } : initialSettings;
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

export async function dashboard(db: DrizzleDb): Promise<Dashboard> {
  const [config, calls, counts] = await Promise.all([
    settings(db),
    db.select().from(voiceCalls).orderBy(desc(voiceCalls.updatedAt)).limit(50),
    db
      .select({ kind: voiceEvents.kind, count: count() })
      .from(voiceEvents)
      .groupBy(voiceEvents.kind)
      .orderBy(asc(voiceEvents.kind)),
  ]);
  return { settings: config, calls: calls.map((row) => summary(row)), counts };
}

async function findCall(db: DrizzleDb, id: string): Promise<StoredCall> {
  const call = await db.select().from(voiceCalls).where(eq(voiceCalls.id, id)).get();
  if (!call) throw new VoiceError("Llamada desconocida", 404);
  return call;
}

export async function callDetail(db: DrizzleDb, id: string): Promise<CallDetail> {
  const [calls, events] = await db.batch([
    db.select().from(voiceCalls).where(eq(voiceCalls.id, id)),
    db.select().from(voiceEvents).where(eq(voiceEvents.callId, id)).orderBy(asc(voiceEvents.revision)),
  ]);
  const call = calls[0];
  if (!call) throw new VoiceError("Llamada desconocida", 404);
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
function latestQuery(db: DrizzleDb, id: string, kinds: string[]) {
  return db
    .select()
    .from(voiceEvents)
    .where(and(eq(voiceEvents.callId, id), inArray(voiceEvents.kind, kinds)))
    .orderBy(desc(voiceEvents.revision))
    .limit(1);
}

// eslint-disable-next-line max-params -- Same shape as the other readers plus the kinds to look for.
export function latestEvent(db: DrizzleDb, id: string, kinds: string[]) {
  return latestQuery(db, id, kinds).get();
}

function recentQuery(db: DrizzleDb, id: string) {
  return db.select().from(voiceEvents).where(eq(voiceEvents.callId, id)).orderBy(desc(voiceEvents.revision)).limit(8);
}

function toHistory(newestFirst: (typeof voiceEvents.$inferSelect)[]) {
  return newestFirst.toReversed().map((row) => visibleEvent(row));
}

export async function recentEvents(db: DrizzleDb, id: string) {
  return toHistory(await recentQuery(db, id));
}

export class RevisionConflict extends VoiceError {
  constructor() {
    super("Otro evento actualizó esta llamada. Reintente el evento.", 409);
  }
}

type EventKey = { id: string; eventId: string; requestKey: string };

function eventQuery(db: DrizzleDb, key: EventKey) {
  return db
    .select()
    .from(voiceEvents)
    .where(and(eq(voiceEvents.callId, key.id), eq(voiceEvents.eventId, key.eventId)));
}

function requireSameRequest(previous: { requestKey: string }, key: EventKey) {
  if (previous.requestKey !== key.requestKey) throw new VoiceError("El identificador ya pertenece a otro evento", 409);
}

async function replay(db: DrizzleDb, key: EventKey) {
  const previous = await eventQuery(db, key).get();
  if (!previous) return null;
  requireSameRequest(previous, key);
  return { call: summary(await findCall(db, key.id)), command: previous.command };
}

type Speaker = "caller" | "supervisor";

// Everything a mutation needs before it decides, in one D1 round trip. Only turns pay for the history.
export async function readCall(db: DrizzleDb, { key, speaker }: { key: EventKey; speaker?: Speaker }) {
  const [calls, events, recent = [], reviews = []] = await db.batch([
    db.select().from(voiceCalls).where(eq(voiceCalls.id, key.id)),
    eventQuery(db, key),
    ...(speaker ? [recentQuery(db, key.id)] : []),
    ...(speaker === "caller" ? [latestQuery(db, key.id, ["review_approved", "review_declined"])] : []),
  ]);
  const call = calls[0];
  if (!call) throw new VoiceError("Llamada desconocida", 404);
  const previous = events[0];
  if (previous) requireSameRequest(previous, key);
  const existing = previous ? { call: summary(call), command: previous.command } : null;
  return { call, existing, history: toHistory(recent), review: reviews[0] };
}

type NewCall = { id: string; scenario?: Settings["scenario"]; stt?: string };

export async function openCall(db: DrizzleDb, { id, scenario, stt }: NewCall) {
  const key = { id, eventId: "$open", requestKey: JSON.stringify({ scenario }) };
  const previous = await replay(db, key);
  if (previous) return previous;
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
