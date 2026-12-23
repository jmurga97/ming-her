import { fixed } from "~/shared/decision-values";

import type { CallDetail } from "~/lib/voice";
import type { Option, Step } from "~/shared/decision-values";

export type Event = CallDetail["events"][number];
export type Thresholds = CallDetail["thresholds"];
type Answer = { choice?: string; confidence?: number; probabilities?: Record<string, number>; noul?: number };
type Judgment = {
  intent?: string;
  confidence?: number;
  injection?: number;
  model?: string;
  urgent?: boolean;
  decision?: string;
  answers?: Record<string, Answer>;
};
type Proposal = { decision: string | null; deadline: string | null; message: string | null };
// What the Worker saved with each spoken turn. Turns from before the tree have fewer fields.
type Lookup = { text: string | null; route: "quick" | "brain"; reason: string; sources: string[]; ms: number };
export type Details = {
  delivery?: string;
  judgment?: Judgment | null;
  proposal?: Proposal | null;
  waitMs?: number | null;
  jevMs?: number;
  totalMs?: number;
  stt?: string;
  lookup?: Lookup | null;
  ticket?: { description: string; urgent: boolean };
};

export function detailsOf(event: Event): Details {
  return event.details;
}

export function isSpoken(event: Event): boolean {
  return event.actor === "caller" || event.actor === "supervisor";
}

const names: Record<string, string> = {
  receipt: "justificante",
  sales: "ventas",
  human: "persona",
  goodbye: "despedida",
  other: "otro",
  approved: "autoriza",
  declined: "rechaza",
  none: "no lo dice",
  today: "hoy",
  afternoon: "esta tarde",
  tomorrow: "mañana",
  yes: "acepta",
  no: "niega",
  wait: "pide tiempo",
  dates: "fecha",
  problem: "problema",
  problem_status: "estado de un problema",
  question: "pregunta",
  visit: "visita",
  delivery: "entrega",
  warranty: "garantía",
};

const reasons: Record<string, string> = {
  direct: "Los fragmentos ya lo dicen: respuesta corta y verificada",
  reasoning: "Hay que calcular o combinar datos: pasa a razonar",
  missing: "La búsqueda no lo encuentra: pasa a razonar",
  unsure: "No está claro que los fragmentos respondan: pasa a razonar",
  invalid_draft: "La respuesta corta no servía: pasa a razonar",
  unverified_draft: "La respuesta corta no estaba respaldada: pasa a razonar",
  error: "Falló la búsqueda rápida: pasa a razonar",
  answered: "Ming Brain buscó, calculó y respondió",
  incomplete: "Ming Brain no terminó la respuesta",
};

const models: Record<string, string> = {
  jev: "Jev",
  clef: "Clef",
  "clef-flash": "Clef-flash",
  "clef-2": "Clef 2",
};

// Calls from before the model could be changed were all judged by Jev.
export function modelName(event: Event): string {
  const id = detailsOf(event).judgment?.model ?? "jev";
  return models[id] ?? id;
}

export function answerName(id: string): string {
  return names[id] ?? (/^\d+$/.test(id) ? `${id} min` : id);
}

// Most likely first. The deadline question has sixteen options: the tail says nothing.
export function choiceOptions(answer: Answer | undefined): Option[] {
  return Object.entries(answer?.probabilities ?? {})
    .map(([id, probability]) => ({ id, label: answerName(id), probability }))
    .toSorted((a, b) => b.probability - a.probability)
    .slice(0, 4);
}

// The last words this person was told before the turn.
export function previousLine(events: Event[], event: Event): string {
  const before = events.slice(0, events.indexOf(event));
  const said = (item: Event) => (event.actor === "supervisor" ? item.command.brief : item.command.text);
  const last = before.findLast((item) => said(item));
  return (last && said(last)) ?? "–";
}

const compare = (value: number, min: number): string => `${fixed(value)} ${value >= min ? "≥" : "<"} ${min}`;

function status(reached: boolean, changed: boolean): Step["status"] {
  if (!reached) return "off";
  return changed ? "hit" : "pass";
}

function jevStep(event: Event): Step {
  const { judgment, jevMs } = detailsOf(event);
  // Supervisor turns from before spoken decisions, or heard just after one, are only written down.
  if (judgment === undefined)
    return { id: "jev", label: "Respuesta del modelo", status: "off", note: "No se le preguntó" };
  const note = judgment ? `Respondió en ${jevMs ?? "–"} ms` : "No respondió: pedir que lo repita";
  return { id: "jev", label: "Respuesta del modelo", status: status(true, !judgment), note };
}

export function intentLimit(limits: Thresholds, intent: string): number {
  if (intent === "goodbye") return limits.goodbye;
  if (intent === "problem") return limits.note;
  if (["question", "dates", "problem_status"].includes(intent)) return limits.info;
  return intent === "receipt" ? limits.consult : limits.action;
}

// Only the ACM lines get here with something to show.
function supportSteps(event: Event): Step[] {
  const { lookup, ticket, judgment } = detailsOf(event);
  const steps: Step[] = [];
  if (judgment?.urgent !== undefined)
    steps.push({
      id: "urgent",
      label: "Urgencia",
      status: status(true, judgment.urgent),
      note: judgment.urgent ? "Peligro para alguien: pasa con una persona sin esperar" : "Sin peligro inmediato",
    });
  if (ticket) steps.push({ id: "ticket", label: "Problema anotado", status: "hit", note: `«${ticket.description}»` });
  if (lookup)
    steps.push({
      id: "lookup",
      label: "Ming Brain",
      status: status(true, true),
      note: `${reasons[lookup.reason] ?? lookup.reason} · ${lookup.ms} ms`,
    });
  return steps;
}

function callerSteps(event: Event, limits: Thresholds): Step[] {
  const details = detailsOf(event);
  const { intent = "", confidence = 0, injection = 0 } = details.judgment ?? {};
  const judged = Boolean(details.judgment);
  const min = intentLimit(limits, intent);
  const allowed = judged && injection < limits.injection;
  const sure = allowed && confidence >= min;
  const idle = intent === "other";
  return [
    jevStep(event),
    {
      id: "guard",
      label: "Guarda contra inyección",
      status: status(judged, !allowed),
      note: judged ? `injection ${compare(injection, limits.injection)}` : "–",
    },
    {
      id: "confidence",
      label: "Seguridad suficiente",
      status: status(allowed, !sure),
      note: allowed ? `${answerName(intent)} ${compare(confidence, min)}` : "–",
    },
    {
      id: "action",
      label: "Petición con acción",
      status: status(sure, idle),
      note: idle ? "Ninguna acción encaja: volver a preguntar" : "La petición tiene una acción prevista",
    },
    {
      id: "repeat",
      label: "No repetir la pregunta",
      status: status(event.kind === "offer_person", true),
      note: "Al segundo fallo seguido, ofrecer una persona",
    },
    {
      id: "recalled",
      label: "Consulta ya resuelta",
      status: status(event.kind === "review_recalled", true),
      note: "Repetir la respuesta sin consultar otra vez",
    },
    ...supportSteps(event),
  ];
}

function supervisorSteps(event: Event): Step[] {
  const details = detailsOf(event);
  const { proposal } = details;
  const decided = Boolean(proposal?.decision);
  const accepted = event.kind.startsWith("review_");
  const read = event.command.brief?.startsWith("Le diré al cliente:") ?? false;
  const extras = [proposal?.deadline && answerName(proposal.deadline), proposal?.message && `«${proposal.message}»`];
  return [
    jevStep(event),
    {
      id: "decision",
      label: "Decisión del supervisor",
      status: status(Boolean(details.judgment), !decided),
      note: proposal?.decision ? answerName(proposal.decision) : "Falta saber si autoriza o rechaza",
    },
    {
      id: "extras",
      label: "Plazo y recado",
      status: status(decided, false),
      note: extras.filter(Boolean).join(" · ") || "Sin plazo ni recado: se usa la frase por defecto",
    },
    {
      id: "read",
      label: "Lectura de confirmación",
      status: status(read || accepted, read),
      note: read ? "Se lee la frase exacta y se pide un sí" : "Solo cuando la propuesta está clara",
    },
    {
      id: "accepted",
      label: "Aceptada tras oírla completa",
      status: status(accepted, true),
      note: accepted ? "Vuelve con el cliente" : "Todavía no llega nada al cliente",
    },
  ];
}

// ponytail: mirrors callerDecision() and supervisorTurn() in apps/api/src/voice/policy.ts for display only;
// save the trace there if they drift.
export function traceSteps(event: Event, limits: Thresholds): Step[] {
  return event.actor === "supervisor" ? supervisorSteps(event) : callerSteps(event, limits);
}

export function median(values: (number | null | undefined)[]): string {
  const sorted = values.flatMap((value) => (typeof value === "number" ? [value] : [])).toSorted((a, b) => a - b);
  return sorted.length > 0 ? `${sorted[Math.floor((sorted.length - 1) / 2)]} ms` : "–";
}
