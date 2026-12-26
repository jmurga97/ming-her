// Exercise the real HTTP handler and a disposable local D1. No provider traffic or persisted dev records.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mock } from "node:test";

import { createDb } from "@ming-her/db/client";
import { turns } from "@ming-her/db/schema";
import { getPlatformProxy } from "wrangler";

import { appRouter } from "../src/trpc/router";
import { quickAnswer } from "../src/voice/brain";
import { handleVoice } from "../src/voice/http";
import { heardTurns, selectLine } from "../src/voice/models";
import { relayedMessage } from "../src/voice/policy";
import { dashboard } from "../src/voice/store";

import type { CallDetail, Dashboard, VoiceCall } from "../src/voice/contracts";

import type { Judgment, SupervisorJudgment } from "../src/voice/models";

type Reply = { call: VoiceCall; command: { type: string; text: string; brief?: string; destination?: string } };

const silentJudgment: SupervisorJudgment = {
  decision: "none",
  deadline: "none",
  message: false,
  answer: "none",
  adds: false,
};
let callerConfidence = 0.99;
let clinicHears: Partial<Judgment> = {};
let quick: string | null = null;
let deep: string | Error = "Hay tres modelos de mesa.";
let supervisorSays: Partial<SupervisorJudgment> = {};
const platform = await getPlatformProxy<Env>({ configPath: "wrangler.jsonc", persist: false, remoteBindings: false });
const db = createDb(platform.env.DB);
const services: Parameters<typeof handleVoice>[1] = {
  db,
  judge: ({ text }) =>
    text === "down"
      ? Promise.reject(new Error("Jev unavailable"))
      : Promise.resolve({
          intent: text,
          confidence: callerConfidence,
          injection: text === "guard" ? 0.99 : 0,
          ...clinicHears,
        }),
  judgeSupervisor: () => Promise.resolve({ ...silentJudgment, ...supervisorSays }),
  react: (input) => selectLine({}, input),
  quickAnswer: () => Promise.resolve({ text: quick, route: "quick", reason: "test", sources: ["Ficha"], ms: 1 }),
  askBrain: () =>
    deep instanceof Error
      ? Promise.reject(deep)
      : Promise.resolve({ text: deep, route: "brain", reason: "answered", sources: ["Ficha"], ms: 1 }),
};
function call(path: string, data?: object) {
  const request = new Request(`http://local/voice/${path}`, {
    method: data ? (path === "settings" ? "PUT" : "POST") : "GET",
    headers: { "content-type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  return handleVoice(request, services);
}
const parent = "calls/insurance";
const post = (route: string, body: object) => call(`${parent}/${route}`, body);
const approve = {
  eventId: "review-1",
  reviewRequestId: "one",
  decision: "approved",
  note: "Importe y referencia cotejados",
};
const turn = (id: string, text: string) => ({ eventId: id, speaker: "caller", text });
async function ok<T = Reply>(response: Promise<Response>): Promise<T> {
  const received = await response;
  assert.equal(received.status, 200, await received.clone().text());
  return received.json() as Promise<T>;
}

try {
  for (const name of ["0000_turns", "0001_receptionist_last_said", "0002_voice_calls"]) {
    const migration = await readFile(new URL(`../migrations/${name}.sql`, import.meta.url), "utf8");
    for (const statement of migration.split("--> statement-breakpoint"))
      await platform.env.DB.prepare(statement.trim()).run();
  }
  const open = { id: "insurance", stt: "flux" };
  const opened = await ok(call("calls", open));
  assert.deepEqual(await ok(call("calls", open)), opened, "Un reintento abrió otra llamada");
  await ok(call("settings", { scenario: "receptionist", reactorPrompt: "Habla de usted" }));
  assert.deepEqual(await ok(call("calls", open)), opened, "Los ajustes nuevos cambiaron una llamada abierta");
  assert.equal((await call("calls", { ...open, scenario: "clinic" })).status, 409);
  const { events: openEvents } = await ok<CallDetail>(call(parent));
  assert.deepEqual(
    openEvents.map((event) => event.kind),
    ["opened"],
  );
  assert.equal((await post("review", approve)).status, 409);
  assert.equal((await ok(post("turns", turn("guard", "guard")))).command.type, "speak");
  callerConfidence = 0.72;
  assert.equal(
    (await ok(post("turns", turn("half", "receipt")))).command.type,
    "speak",
    "Media frase llamó al supervisor",
  );
  callerConfidence = 0.99;
  const consult = await ok(post("turns", { ...turn("one", "receipt"), waitMs: 812 }));
  assert.equal(consult.command.type, "consult");
  assert.match(consult.command.brief ?? "", /REC-4831/);
  assert.equal((await post("turns", turn("one", "other"))).status, 409);
  assert.equal((await post("turns", { ...turn("slow", "other"), waitMs: -1 })).status, 400);
  assert.equal((await post("review", approve)).status, 409);
  await ok(post("events", { eventId: "two", kind: "held" }));
  await ok(post("events", { eventId: "three", kind: "supervisor_contacted" }));
  await ok(post("turns", { eventId: "four", speaker: "supervisor", text: "Sí, coincide" }));
  const pending: CallDetail = await ok<CallDetail>(call(parent));
  assert.equal(pending.call.status, "reviewing");
  assert.equal(pending.reviewRequestId, approve.reviewRequestId);
  // What the decision tree needs to compare calls.
  assert.equal(pending.events[0].details.stt, "flux");
  assert.equal(pending.events.find((event) => event.eventId === "one")?.details.waitMs, 812);
  assert.equal(pending.thresholds.supervisor.answer, 0.6);
  assert.equal((await post("review", { eventId: "no-request", decision: "approved" })).status, 400);
  // An open panel sends the revision it has: null while it is current, and everything in any other case.
  const { revision } = pending.call;
  assert.equal(await ok(call(`${parent}?since=${revision}`)), null, "Un sondeo sin cambios reenvió la llamada");
  for (const since of [revision - 1, revision + 1, "", "x", "-1", "1e0", "NaN"])
    assert.deepEqual(await ok(call(`${parent}?since=${since}`)), pending, `since=${since} perdió la llamada`);
  assert.equal((await call("calls/unknown?since=0")).status, 404);
  assert.equal(pending.caseFile?.policy, "HOG-20481");
  const both = await Promise.all([
    post("review", approve),
    post("review", approve),
    post("turns", { eventId: "late", speaker: "supervisor", text: "Referencia comprobada" }),
  ]);
  assert.deepEqual(
    both.map((r) => r.status),
    [200, 200, 200],
  );
  assert.equal((await post("review", { ...approve, eventId: "conflict", decision: "declined" })).status, 409);
  const resumed = await ok(post("events", { eventId: "five", kind: "resumed" }));
  assert.match(resumed.call.lastReply, /15 minutos/);
  assert.equal((await ok(post("turns", turn("six", "receipt")))).call.status, "resolved");
  await ok(post("events", { eventId: "seven", kind: "ended" }));
  assert.equal((await post("turns", turn("eight", "receipt"))).status, 409);
  await ok(call("calls", { id: "decline", scenario: "insurance" }));
  const denied = (route: string, body: object) => call(`calls/decline/${route}`, body);
  await ok(denied("turns", turn("d1", "receipt")));
  await ok(denied("events", { eventId: "d2", kind: "held" }));
  await ok(denied("events", { eventId: "d2-contact", kind: "supervisor_contacted" }));
  const noAnswer = await ok(denied("events", { eventId: "d3", kind: "consult_failed", detail: "timeout" }));
  assert.equal(noAnswer.call.status, "active");
  assert.equal((await denied("review", approve)).status, 409);
  await ok(denied("turns", turn("d4", "receipt")));
  await ok(denied("events", { eventId: "d5", kind: "held" }));
  await ok(denied("events", { eventId: "d6", kind: "supervisor_contacted" }));
  const staleClick = { ...approve, reviewRequestId: "d1" };
  assert.equal(
    (await denied("review", staleClick)).status,
    409,
    "Una pestaña de la consulta vencida autorizó la siguiente",
  );
  assert.equal((await ok<CallDetail>(call("calls/decline"))).reviewRequestId, "d4");
  const refusal = await ok(
    denied("review", { eventId: "d7", reviewRequestId: "d4", decision: "declined", note: "Justificante ilegible" }),
  );
  assert.equal(refusal.call.status, "declined");
  assert.match(refusal.call.lastReply, /no ha autorizado/);
  const hangup = await ok(denied("events", { eventId: "d8", kind: "ended" }));
  assert.equal(hangup.call.status, "ended");
  assert.equal((await denied("events", { eventId: "d9", kind: "resumed" })).status, 409);
  const sales = await ok(call("calls", { id: "sales" }));
  assert.equal(sales.call.scenario, "receptionist");
  const transfer = await ok(call("calls/sales/turns", turn("s1", "sales")));
  assert.equal(transfer.command.destination, "sales");
  const busy = await ok(call("calls/sales/events", { eventId: "s2", kind: "transfer_failed" }));
  assert.match(busy.command.text, /con ventas/);
  await ok(call("calls/sales/turns", turn("s3", "sales")));
  await ok(call("calls/sales/events", { eventId: "s4", kind: "transferred" }));

  // Nobody stays trapped: a direct request, a second miss, a failing judge and silence all lead somewhere.
  const person = (route: string, body: object) => ok(call(`calls/person/${route}`, body));
  await ok(call("calls", { id: "person", scenario: "insurance" }));
  assert.match((await person("turns", turn("p1", "other"))).command.text, /justificante/);
  assert.match((await person("turns", { ...turn("p2", "other"), delivery: "unheard" })).command.text, /justificante/);
  assert.match((await person("turns", { ...turn("p3", "other"), delivery: "played" })).command.text, /una persona/);
  assert.equal((await person("turns", turn("p4", "human"))).command.destination, "operator");
  assert.match((await person("events", { eventId: "p5", kind: "transfer_failed" })).command.text, /una persona/);
  await person("turns", turn("p6", "down"));
  assert.equal((await person("turns", turn("p7", "down"))).command.destination, "operator");
  await person("events", { eventId: "p8", kind: "transfer_failed" });
  assert.equal((await person("events", { eventId: "p9", kind: "silence" })).command.type, "speak");
  assert.equal((await person("turns", turn("p10", "guard"))).command.type, "speak");
  assert.equal((await person("events", { eventId: "p11", kind: "silence" })).command.type, "speak");
  const silent = await person("events", { eventId: "p12", kind: "silence" });
  assert.equal(silent.command.type, "end");
  assert.equal(silent.call.status, "ending");
  const badDelivery = { ...turn("p13", "other"), delivery: "maybe" };
  assert.equal((await call("calls/person/turns", badDelivery)).status, 400);

  // The judge sees only what the caller heard: p1 was withheld, p2 was played.
  const { events: personEvents } = await ok<CallDetail>(call("calls/person"));
  const heard = heardTurns(personEvents.slice(0, 4), "unheard");
  assert.deepEqual(
    heard.map((entry) => entry.reply !== ""),
    [true, false, true, false],
  );

  // The supervisor decides by voice: nothing is decided until a read-back they heard in full is accepted.
  const spoken = (route: string, body: object) => ok(call(`calls/spoken/${route}`, body));
  let turnId = 0;
  const says = (text: string, judgment: Partial<SupervisorJudgment>, delivery = "played") => {
    supervisorSays = judgment;
    return spoken("turns", { eventId: `v${turnId++}`, speaker: "supervisor", text, delivery });
  };
  const consultation = async (id: string) => {
    await spoken("turns", turn(id, "receipt"));
    await spoken("events", { eventId: `${id}-held`, kind: "held" });
    await spoken("events", { eventId: `${id}-contact`, kind: "supervisor_contacted" });
  };
  await ok(call("calls", { id: "spoken", scenario: "insurance" }));
  await consultation("c1");
  const first = await says("Sí, en media hora", { decision: "approved", deadline: "30", answer: "yes" });
  assert.equal(first.call.status, "reviewing");
  assert.equal(first.command.text, "", "La propuesta privada llegó al cliente");
  assert.match(first.command.brief ?? "", /media hora.*¿Es correcto\?/);
  const lost = await spoken("events", { eventId: "lost", kind: "consult_failed" });
  assert.match(lost.command.text, /¿Quiere que lo consulte otra vez\?/);
  assert.match((await spoken("turns", turn("hello", "other"))).command.text, /sigue pendiente/);
  await consultation("c2");
  assert.equal((await says("Sí", { answer: "yes" })).call.status, "reviewing", "Un sí aceptó una propuesta anterior");
  const callBack = "No, no está conciliado, dile dile que que llame en la tarde. Por favor.";
  const refused = await says(callBack, { decision: "declined", message: true });
  assert.match(refused.command.brief ?? "", /no ha autorizado.*Me indican que llame en la tarde\. ¿Es correcto\?/);
  assert.equal((await says("Sí", { answer: "yes" }, "interrupted")).call.status, "reviewing");
  assert.match((await says("No", { answer: "no" })).command.brief ?? "", /¿Qué quiere que le diga/);
  // Asking for time gets one answer and then silence. A yes afterwards still needs a fresh read-back.
  assert.match((await says("Espera", { decision: "wait", adds: true })).command.brief ?? "", /espero/);
  assert.equal((await says("Ya va", { decision: "wait", adds: true })).command.brief, undefined);
  assert.equal((await says("Un momento", { decision: "wait" })).command.brief, undefined);
  await says("Está todo bien", { decision: "approved" });
  await says("Espera", { decision: "wait" }, "interrupted");
  await says("Un momento", { decision: "wait" });
  assert.equal(
    (await says("Sí", { answer: "yes" })).call.status,
    "reviewing",
    "Un sí tras la espera cerró la decisión",
  );
  assert.match((await says("Pero mañana", { deadline: "tomorrow" })).command.brief ?? "", /Mañana tramitará/);
  const unclear = await says("Sí, pero no sé si…", { answer: "yes", adds: true });
  assert.equal(unclear.call.status, "reviewing", "Un «sí, pero» cerró la decisión");
  const tooSoon = await says("Eso es", { answer: "yes" });
  assert.equal(tooSoon.call.status, "reviewing", "Se aceptó algo que no se acababa de leer");
  const agreed = await says("Sí, eso es", { answer: "yes" });
  assert.equal(agreed.call.status, "approved");
  assert.match(agreed.call.lastReply, /^Gracias por esperar.*Mañana tramitará/);
  await spoken("events", { eventId: "back", kind: "resumed" });
  assert.match((await spoken("turns", turn("again", "receipt"))).command.text, /^El equipo.*Mañana tramitará/);
  assert.match((await spoken("turns", turn("hello2", "other"))).command.text, /Sigo con usted/);
  assert.equal(relayedMessage("Dígale que envíe el documento firmado."), "envíe el documento firmado");
  assert.equal(relayedMessage("Correcto, pero que llame antes."), "llame antes");
  assert.equal(relayedMessage("Que llame mañana"), "llame mañana");
  assert.equal(relayedMessage("Está todo bien"), null);

  // The clinic line: a fixed date, a problem told in two halves, danger, and questions for Ming Brain.
  const clinic = (route: string, body: object) => ok(call(`calls/clinic/${route}`, body));
  const clinicSays = (id: string, { text, ...heard }: Partial<Judgment> & { text: string }) => {
    clinicHears = heard;
    return clinic("turns", turn(id, text));
  };
  await ok(call("calls", { id: "clinic", scenario: "clinic" }));
  assert.match((await clinicSays("k1", { text: "dates", date: "visit" })).command.text, /14 de enero/);
  assert.match((await clinicSays("k2", { text: "dates", date: "none" })).command.text, /¿Quiere la fecha/);
  assert.match((await clinicSays("k3", { text: "dates", date: "none" })).command.text, /una persona/);
  assert.match((await clinicSays("k4", { text: "problem", described: false })).command.text, /¿Qué equipo es/);
  await clinicSays("k5", { text: "No calienta", intent: "problem", described: true });
  const status = await clinicSays("k6", { text: "problem_status" });
  assert.match(status.command.text, /que me ha contado está anotado/);
  quick = "Sí, vendemos autoclaves de mesa.";
  assert.equal((await clinicSays("k7", { text: "question" })).command.text, quick);
  quick = null;
  const asked = await clinicSays("k8", { text: "question" });
  assert.equal(asked.command.type, "lookup");
  assert.equal(asked.call.status, "looking_up");
  assert.equal((await call("calls/clinic/turns", turn("k9", "question"))).status, 409);
  const found = await clinic("lookup", { eventId: "k10" });
  assert.equal(found.command.text, deep);
  assert.equal(found.call.status, "active");
  assert.equal((await clinic("lookup", { eventId: "k10" })).command.text, deep, "Un reintento cambió la respuesta");
  assert.equal((await call("calls/clinic/lookup", { eventId: "k11" })).status, 409);
  deep = new Error("Ming Brain is down");
  await clinicSays("k12", { text: "question" });
  const unanswered = await clinic("lookup", { eventId: "k13" });
  assert.match(unanswered.command.text, /No he podido consultarlo.*una persona/);
  assert.equal(unanswered.call.status, "active");
  const danger = await clinicSays("k14", { text: "human", urgent: true, confidence: 0.4 });
  assert.equal(danger.command.destination, "operator");
  const { events: clinicEvents } = await ok<CallDetail>(call("calls/clinic"));
  const ticketOf = (id: string) => clinicEvents.find((event) => event.eventId === id)?.details.ticket;
  assert.deepEqual(ticketOf("k5"), { description: "problem No calienta", urgent: false });
  assert.deepEqual(ticketOf("k14"), { description: "human", urgent: true });
  clinicHears = {};

  // 7000 answers anyone, so the panel cannot give it the staff line.
  assert.equal((await call("settings", { scenario: "staff", reactorPrompt: "" })).status, 400);
  await ok(call("calls", { id: "staff", scenario: "staff" }));
  assert.equal((await ok(call("calls/staff/turns", turn("i1", "question")))).command.type, "lookup");

  // Without the secret the staff line stays closed, and the clinic line never uses the staff token.
  const tokens = { BRAIN_URL: "http://brain", BRAIN_CLINIC_TOKEN: "clinic", BRAIN_STAFF_TOKEN: "staff" };
  const sent: string[] = [];
  const brainStub = mock.method(globalThis, "fetch", (_url: string, init: { headers: { authorization: string } }) => {
    sent.push(init.headers.authorization);
    return Promise.resolve(Response.json({ result: { data: [] } }));
  });
  const search = (env: object, scenario: string) =>
    quickAnswer({ ...tokens, ...env }, { call: { scenario } as never, history: [], text: "hola", delivery: "played" });
  await assert.rejects(search({}, "staff"), /no está configurado/);
  await search({ VOICE_SECRET: "x" }, "staff");
  await search({ VOICE_SECRET: "x" }, "clinic");
  assert.deepEqual(sent, ["Bearer staff", "Bearer clinic"]);
  brainStub.mock.restore();

  // The inspector polls the same way. A retried turn replaces its row and must count as a change.
  const live = appRouter.createCaller({ db }).live;
  const say = (turnIndex: number, reply: string) => {
    const row = { conversationId: "conv", turnIndex, utterance: "Hola", outcome: "reply", reply, totalMs: 1 };
    return db
      .insert(turns)
      .values(row)
      .onConflictDoUpdate({ target: [turns.conversationId, turns.turnIndex], set: row });
  };
  const seen = async (since?: unknown) => {
    const data = await live({ conversationId: "conv", since: since as number });
    return data && { version: data.version, replies: data.turns.map((row) => row.reply) };
  };
  assert.deepEqual(await seen(), { version: null, replies: [] });
  await say(1, "a");
  await say(2, "b");
  const before = await seen();
  assert.equal(await seen(before?.version), null, "Un sondeo sin cambios reenvió la conversación");
  await say(1, "c");
  const rewritten = await seen(before?.version);
  assert.deepEqual(rewritten?.replies, ["c", "b"], "Un turno reescrito no llegó al panel");
  for (const since of [undefined, null, "3", Number(rewritten?.version) + 1])
    assert.deepEqual(await seen(since), rewritten, `since=${since} perdió la conversación`);
  // A turn written just before or just after the version is read must not be hidden from the next poll.
  for (const [turnIndex, writeFirst] of [
    [3, true],
    [4, false],
  ] as const) {
    const racing = Object.create(db) as typeof db;
    racing.get = (async (query: Parameters<typeof db.get>[0]) => {
      if (writeFirst) await say(turnIndex, "d");
      const row = await db.get(query);
      if (!writeFirst) await say(turnIndex, "d");
      return row;
    }) as typeof db.get;
    const raced = await appRouter.createCaller({ db: racing }).live({ conversationId: "conv" });
    const shown = (await seen(raced?.version))?.replies.length ?? raced?.turns.length;
    assert.equal(shown, turnIndex, "Se perdió un turno simultáneo");
  }
  // Without the counter every poll gets the full answer.
  const blind = Object.create(db) as typeof db;
  blind.get = (() => Promise.reject(new Error("not authorized"))) as unknown as typeof db.get;
  const full = await appRouter
    .createCaller({ db: blind })
    .live({ conversationId: "conv", since: rewritten?.version ?? undefined });
  assert.deepEqual([full?.version, full?.turns.length], [null, 4]);

  const board: Dashboard = await ok<Dashboard>(call("dashboard"));
  const count = (kind: string) => board.counts.find((row) => row.kind === kind)?.count;
  assert.equal(count("review_approved"), 2);
  assert.equal(count("transfer_requested"), 4);
  assert.equal(count("transferred"), 1);
  // An open panel sends the version it has: null while it is current, and everything in any other case.
  const panel = (since: unknown) => ok<Dashboard | null>(call(`dashboard?since=${since}`));
  const { version, ...rest } = (await panel("")) ?? {};
  assert.deepEqual(rest, board, "El panel con since perdió datos");
  assert.ok(version && !("version" in board));
  assert.equal(await panel(version), null, "Un sondeo sin cambios reenvió el panel");
  assert.deepEqual(await panel(version.slice(1)), { ...rest, version });
  // A new call, a change to an old call, and each setting must reach a panel that was current.
  let held = version;
  for (const [change, path, body] of [
    ["llamada nueva", "calls", { id: "latest" }],
    ["llamada antigua", "calls/latest/events", { eventId: "hangup", kind: "ended" }],
    ["escenario", "settings", { scenario: "clinic", reactorPrompt: "Habla de usted" }],
    ["instrucciones", "settings", { scenario: "clinic", reactorPrompt: "Habla de tú" }],
  ] as const) {
    await ok(call(path, body));
    const changed: Dashboard | null = await panel(held);
    const { version: next, ...data } = changed ?? {};
    assert.ok(next, `El panel no vio el cambio: ${change}`);
    assert.deepEqual(data, await ok(call("dashboard")));
    assert.equal(await panel(next), null);
    held = next;
  }
  // A change stored just before or just after the version is read must not be hidden from the next poll.
  for (const writeFirst of [true, false]) {
    const racing = Object.create(db) as typeof db;
    const write = () => ok(call("calls", { id: `raced-${writeFirst}` }));
    racing.batch = (async (queries: Parameters<typeof db.batch>[0]) => {
      if (writeFirst) await write();
      const rows = await db.batch(queries);
      if (!writeFirst) await write();
      return rows;
    }) as unknown as typeof db.batch;
    const raced = await dashboard(racing, "");
    const shown = (await panel(raced?.version)) ?? raced;
    assert.equal(shown?.calls.length, (await ok<Dashboard>(call("dashboard"))).calls.length, "Se perdió una llamada");
  }
  for (const id of ["insurance", "decline", "sales", "person", "spoken", "clinic", "staff"]) {
    const detail = await ok<CallDetail>(call(`calls/${id}`));
    console.log(`D1 ${id} (${detail.call.policyVersion}): ${detail.events.map((event) => event.kind).join(" → ")}`);
  }
} finally {
  await platform.dispose();
}

// Exercise both model adapters locally, including an unfaithful draft and a forged action.
const provider = { JEV_API_KEY: "test", WORKERS_AI_ACCOUNT_ID: "test", WORKERS_AI_TOKEN: "test" };
const style = {
  prompt: "Breve",
  lines: ["¿Desea hablar con ventas?", "¿Le paso con el equipo de ventas?"],
  utterance: "hola",
  allowDraft: true,
};
let draft = "¿Quiere contactar con ventas?";
let fidelity = 0.99;
const stub = mock.method(globalThis, "fetch", (url: string) =>
  Promise.resolve(
    Response.json(
      url.startsWith("https://api.typesafe.ai/")
        ? { answers: { faithful: { noul: fidelity }, relevant: { noul: 0.98 } } }
        : { result: { response: draft } },
    ),
  ),
);
try {
  const verified = await selectLine(provider, style);
  assert.equal(verified.text, draft);
  assert.match(verified.reactor, /^verified_draft:/);
  fidelity = 0.1;
  assert.equal((await selectLine(provider, style)).reactor, "unverified_draft");
  draft = "Su prima ya está conciliada";
  assert.equal((await selectLine(provider, { ...style, allowDraft: false })).text, style.lines[0]);
  draft = "1";
  assert.equal((await selectLine(provider, { ...style, allowDraft: false })).text, style.lines[1]);
  console.log("Voice reactor: verified drafts, constrained selection and fallback OK");
} finally {
  stub.mock.restore();
}
