import { callerDecision, pbxChange, requireState, reviewChange, supervisorTurn, VoiceError } from "./policy";
import { isFixedLine, scenarios } from "./scenarios";
import {
  callDetail,
  commitChange,
  dashboard,
  findCall,
  latestEvent,
  openCall,
  recentEvents,
  replay,
  RevisionConflict,
  saveSettings,
} from "./store";
import { LOOKUP_FAILED } from "./support";

import type { askBrain, quickAnswer } from "./brain";
import type { Delivery, Settings, StoredCall } from "./contracts";
import type { judgeSupervisor, judgeVoice, selectLine } from "./models";
import type { Change, Proposal } from "./policy";
import type { DrizzleDb } from "@ming-her/db/client";
import type { VoiceCommand } from "@ming-her/db/schema";

type Body = Record<string, unknown>;
interface Services {
  db: DrizzleDb;
  judge: (input: Parameters<typeof judgeVoice>[1]) => ReturnType<typeof judgeVoice>;
  judgeSupervisor: (input: Parameters<typeof judgeSupervisor>[1]) => ReturnType<typeof judgeSupervisor>;
  react: (input: Parameters<typeof selectLine>[1]) => ReturnType<typeof selectLine>;
  quickAnswer: (input: Parameters<typeof quickAnswer>[1]) => ReturnType<typeof quickAnswer>;
  askBrain: (input: Parameters<typeof askBrain>[1]) => ReturnType<typeof askBrain>;
}

function stringValue(value: unknown, limit: number) {
  if (typeof value !== "string" || value.length > limit) throw new VoiceError("El campo de texto es inválido", 400);
  return value.trim();
}

function identifier(value: unknown) {
  const id = stringValue(value, 128);
  if (!/^[\w.:-]+$/.test(id)) throw new VoiceError("Identificador inválido", 400);
  return id;
}

function scenario(value: unknown): Settings["scenario"] {
  if (typeof value !== "string" || !Object.hasOwn(scenarios, value)) throw new VoiceError("Escenario desconocido", 400);
  return value as Settings["scenario"];
}

function deliveryValue(value: unknown): Delivery {
  if (value !== "played" && value !== "interrupted" && value !== "unheard")
    throw new VoiceError("Entrega de la locución inválida", 400);
  return value;
}

// Time between the last sound of speech and its final text. Null when the voice service could not tell.
function waitValue(value: unknown) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 60_000)
    throw new VoiceError("Espera del turno inválida", 400);
  return value;
}

async function jsonBody(request: Request): Promise<Body> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw new VoiceError("Se requiere application/json", 415);
  const value = await request.json().catch(() => null);
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new VoiceError("Se requiere un objeto JSON", 400);
  return value as Body;
}

type TurnInput = { call: StoredCall; text: string; delivery: Delivery; waitMs: number | null };

const speak = (text: string) => ({ type: "speak" as const, text });

function lookupFailed(call: StoredCall) {
  const status = call.status === "looking_up" ? ("active" as const) : call.status;
  return { kind: "lookup_failed", status, command: speak(LOOKUP_FAILED) };
}

async function callerTurn(services: Services, input: TurnInput) {
  const { call, text, delivery, waitMs } = input;
  requireState(call.status === "active" || call.status === "resolved");
  const [history, review] = await Promise.all([
    recentEvents(services.db, call.id),
    latestEvent(services.db, call.id, ["review_approved", "review_declined"]),
  ]);
  const start = Date.now();
  const judgment = await services.judge({ call, history, text, delivery }).catch(() => null);
  const jevMs = Date.now() - start;
  const previous = history.findLast((event) => event.actor === "caller");
  const decision = callerDecision(call, {
    judgment,
    previousKind: delivery === "unheard" ? undefined : previous?.kind,
    consultFailed: history.some((event) => event.kind === "consult_failed"),
    reviewed: review?.command.text,
    text,
    history,
  });
  const base = { actor: "caller" as const, text };
  const details = { delivery, waitMs, judgment, jevMs, ticket: decision.ticket };
  if (decision.kind === "lookup_requested") {
    const lookup = await services.quickAnswer({ call, history, text, delivery }).catch(() => null);
    const spent = { ...details, lookup, totalMs: Date.now() - start };
    if (!lookup) return { ...base, ...lookupFailed(call), details: spent };
    if (lookup.text)
      return { ...base, kind: "answered", status: call.status, command: speak(lookup.text), details: spent };
    return { ...base, ...decision, command: { ...decision.command, text: decision.lines[0] }, details: spent };
  }
  const { text: reply, reactor } = await services.react({
    prompt: call.reactorPrompt,
    lines: decision.lines,
    utterance: text,
    allowDraft: decision.kind === "clarify",
  });
  return {
    ...base,
    kind: decision.kind,
    status: decision.status,
    command: { ...decision.command, text: reply },
    details: { ...details, reactor, totalMs: Date.now() - start },
  };
}

// The second half of a question that needed more than a search. The caller is on hold.
async function lookupTurn(services: Services, call: StoredCall): Promise<Change> {
  requireState(call.status === "looking_up");
  const [history, question] = await Promise.all([
    recentEvents(services.db, call.id),
    latestEvent(services.db, call.id, ["lookup_requested"]),
  ]);
  const lookup = await services
    .askBrain({ call, history, text: question?.text ?? "", delivery: "played" })
    .catch((error: unknown) => {
      console.error("Ming Brain could not answer", error);
      return null;
    });
  const base = { actor: "agent" as const, text: "", details: { lookup } };
  if (!lookup?.text) return { ...base, ...lookupFailed(call) };
  return { ...base, kind: "answered", status: "active", command: speak(lookup.text) };
}

async function reviewerTurn(services: Services, input: TurnInput) {
  const { call, text, delivery, waitMs } = input;
  if (call.status !== "reviewing") return supervisorTurn(call, { text, delivery, judgment: null, pending: null });
  const history = await recentEvents(services.db, call.id);
  // A proposal belongs to the consultation where it was made.
  const current = history.slice(history.findLastIndex((event) => event.kind === "consult_requested") + 1);
  const last = current.findLast((event) => event.actor === "supervisor");
  const pending = (last?.details.proposal ?? null) as Proposal | null;
  const start = Date.now();
  const asked = current.findLast((event) => event.actor === "supervisor" && event.command.brief)?.command.brief;
  const judgment = await services.judgeSupervisor({ text, proposed: Boolean(pending?.decision) }).catch(() => null);
  const change = supervisorTurn(call, { text, judgment, pending, delivery, asked });
  const jevMs = Date.now() - start;
  return { ...change, details: { ...change.details, waitMs, jevMs, totalMs: jevMs } };
}

function eventInput(route: string, body: Body) {
  switch (route) {
    case "lookup":
      return { route } as const;
    case "events":
      return { route, kind: stringValue(body.kind, 40), detail: stringValue(body.detail ?? "", 1000) } as const;
    case "review": {
      const { decision } = body;
      if (decision !== "approved" && decision !== "declined") throw new VoiceError("Decisión inválida", 400);
      return {
        route,
        decision,
        reviewRequestId: identifier(body.reviewRequestId),
        note: stringValue(body.note ?? "", 500),
      } as const;
    }
    case "turns": {
      const { speaker } = body;
      const text = stringValue(body.text, 3000);
      if (!text || (speaker !== "caller" && speaker !== "supervisor")) throw new VoiceError("Turno inválido", 400);
      return {
        route,
        speaker,
        text,
        delivery: deliveryValue(body.delivery ?? "played"),
        waitMs: waitValue(body.waitMs),
      } as const;
    }
    default:
      throw new VoiceError("Ruta desconocida", 404);
  }
}

async function mutate(services: Services, args: { id: string; route: string; body: Body }) {
  const { id, route, body } = args;
  const input = eventInput(route, body);
  const key = { id, eventId: identifier(body.eventId), requestKey: JSON.stringify(input) };
  const attempt = async () => {
    const call = await findCall(services.db, id);
    const existing = await replay(services.db, key);
    if (existing) return existing;
    switch (input.route) {
      case "lookup":
        return commitChange(services.db, { call, key, change: await lookupTurn(services, call) });
      case "events":
        return commitChange(services.db, { call, key, change: pbxChange(call, input) });
      case "review": {
        const request = await latestEvent(services.db, id, ["consult_requested"]);
        requireState(input.reviewRequestId === request?.eventId);
        return commitChange(services.db, { call, key, change: reviewChange(call, input) });
      }
      case "turns": {
        const answer = input.speaker === "caller" ? callerTurn : reviewerTurn;
        const change = await answer(services, { call, ...input });
        return commitChange(services.db, { call, key, change });
      }
    }
  };
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof RevisionConflict)) throw error;
    // Concurrent final STT, PBX hangup or operator clicks must recheck the new state.
    return attempt();
  }
}

// Tells the voice service which audio it can keep. Only in the response: the event stores what was said.
function markFixed<T extends { command: VoiceCommand }>(result: T) {
  if (!isFixedLine(result.command.text)) return result;
  return { ...result, command: { ...result.command, fixed: true } };
}

async function changeSettings(request: Request, services: Services) {
  const body = await jsonBody(request);
  const selected = scenario(body.scenario);
  // 7000 answers anyone. The staff line has its own extension.
  if (selected === "staff") throw new VoiceError("La línea interna no puede atender la extensión 7000", 400);
  return saveSettings(services.db, {
    scenario: selected,
    reactorPrompt: stringValue(body.reactorPrompt, 1000),
  });
}

async function dispatch(request: Request, services: Services) {
  const { pathname } = new URL(request.url);
  if (pathname === "/voice/dashboard" && request.method === "GET") return dashboard(services.db);
  if (pathname === "/voice/settings" && request.method === "PUT") return changeSettings(request, services);
  if (pathname === "/voice/calls" && request.method === "POST") {
    const body = await jsonBody(request);
    const opened = await openCall(services.db, {
      id: identifier(body.id),
      scenario: body.scenario === undefined ? undefined : scenario(body.scenario),
      stt: body.stt === undefined ? undefined : identifier(body.stt),
    });
    return markFixed(opened);
  }
  const match = /^\/voice\/calls\/([^/]+)(?:\/(turns|events|review|lookup))?$/.exec(pathname);
  if (!match) throw new VoiceError("Ruta desconocida", 404);
  const id = identifier(match[1]);
  if (!match[2] && request.method === "GET") return callDetail(services.db, id);
  if (match[2] && request.method === "POST")
    return markFixed(await mutate(services, { id, route: match[2], body: await jsonBody(request) }));
  throw new VoiceError("Método no permitido", 405);
}

export async function handleVoice(request: Request, services: Services): Promise<Response> {
  try {
    return Response.json(await dispatch(request, services), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof VoiceError) return Response.json({ error: error.message }, { status: error.status });
    console.error("Voice control failed", error);
    return Response.json({ error: "No se pudo guardar o consultar la llamada" }, { status: 500 });
  }
}
