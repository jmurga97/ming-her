import { deadlines, personLines, scenarios } from "./scenarios";
import { isAcm, supportDecision } from "./support";
import { MAX_INJECTION, MIN_INTENT_CONFIDENCE } from "../agent/policy";

import type { Delivery, StoredCall, VoiceEvent } from "./contracts";
import type { Judgment, SupervisorJudgment } from "./models";
import type { VoiceCommand } from "@ming-her/db/schema";

export class VoiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function requireState(valid: boolean) {
  if (!valid) throw new VoiceError("El estado de la llamada ha cambiado. Actualice la ficha.", 409);
}

export interface Change {
  status: StoredCall["status"];
  actor: VoiceEvent["actor"];
  kind: string;
  text: string;
  command: VoiceCommand;
  details?: Record<string, unknown>;
  reviewDecision?: StoredCall["reviewDecision"];
  reviewNote?: string;
}

const noCommand: VoiceCommand = { type: "none", text: "" };

export function pbxChange(call: StoredCall, input: { kind: string; detail: string }): Change {
  const { kind, detail } = input;
  requireState(!["ended", "failed", "transferred"].includes(call.status));
  const base = { actor: "pbx" as const, kind, text: detail, command: noCommand };
  switch (kind) {
    case "held":
      requireState(call.status === "consulting");
      return { ...base, status: "held" };
    case "supervisor_contacted":
      requireState(call.status === "held");
      return { ...base, status: "reviewing" };
    case "resumed":
      requireState(call.status === "approved" || call.status === "declined");
      return { ...base, status: "resolved" };
    case "transferred":
      requireState(call.status === "transferring");
      return { ...base, status: "transferred" };
    case "consult_failed":
      requireState(["consulting", "held", "reviewing"].includes(call.status));
      return {
        ...base,
        status: "active",
        command: {
          type: "speak",
          text: `Gracias por esperar. El equipo de recibos no ha podido confirmar la revisión. ${scenarios.insurance.pending[0]}`,
        },
      };
    case "transfer_failed":
      requireState(call.status === "transferring");
      return {
        ...base,
        status: "active",
        command: {
          type: "speak",
          text:
            call.lastReply === personLines.transfer || isAcm(call)
              ? "Nadie del equipo ha podido atender la llamada. ¿Quiere que le vuelva a pasar con una persona?"
              : "Ventas no ha podido atender la llamada. ¿Quiere que le vuelva a pasar con ventas?",
        },
      };
    case "silence":
      requireState(call.status === "active" || call.status === "resolved");
      return call.lastReply === personLines.silence
        ? { ...base, status: "ending", command: { type: "end", text: personLines.silentGoodbye } }
        : { ...base, status: call.status, command: { type: "speak", text: personLines.silence } };
    case "ended":
      return { ...base, status: "ended" };
    case "failed":
      return { ...base, status: "failed" };
    default:
      throw new VoiceError("Evento de telefonía desconocido", 400);
  }
}

// What the supervisor wants the caller to hear. It stays private until they confirm the read-back.
export interface Proposal {
  decision: "approved" | "declined" | null;
  deadline: string | null;
  message: string | null;
}

const THANKS = "Gracias por esperar. ";
const WAITING = "De acuerdo, espero. Avíseme cuando lo tenga.";
// Half a sentence can sound like a request. Ringing a person needs more certainty than a question does.
export const MIN_CONSULT_CONFIDENCE = 0.8;

function reviewReply(call: StoredCall, { decision, deadline, message }: Proposal) {
  const eta = (deadline && deadlines[deadline]) || (message ? "" : `en unos ${call.caseFile?.etaMinutes} minutos`);
  const parts =
    decision === "approved"
      ? [
          "El equipo de recibos ha validado su justificante.",
          eta && `${eta[0].toUpperCase()}${eta.slice(1)} tramitará la conciliación de su prima.`,
        ]
      : [
          "El equipo de recibos ha revisado el justificante y no ha autorizado su conciliación.",
          !message && "Puede solicitar una nueva revisión con el justificante completo.",
        ];
  return THANKS + [...parts, message && `Me indican que ${message}.`].filter(Boolean).join(" ");
}

// "Dile, dile que que llame en la tarde. Por favor." → "llame en la tarde"
export function relayedMessage(text: string) {
  const clean = text.replaceAll(/(?<!\p{L})(\p{L}+)(?:[\s,]+\1(?!\p{L}))+/giu, "$1");
  const [, ...said] = clean.replace(/^que /i, "dile que ").split(/(?<!\p{L})(?:\p{L}*les?,?|pero|y)\s+que\s+/iu);
  return said.at(-1)?.split(/[.!?]/)[0].trim().slice(0, 200) || null;
}

export function reviewChange(call: StoredCall, input: { decision: "approved" | "declined"; note: string }): Change {
  requireState(call.status === "reviewing" && call.caseFile !== null);
  return {
    status: input.decision,
    actor: "operator",
    kind: `review_${input.decision}`,
    text: input.note,
    reviewNote: input.note,
    reviewDecision: input.decision,
    command: {
      type: "speak",
      text: reviewReply(call, { decision: input.decision, deadline: null, message: null }),
    },
  };
}

function readBack(call: StoredCall, proposal: Proposal) {
  return `Le diré al cliente: ${reviewReply(call, proposal).replace(THANKS, "")} ¿Es correcto?`;
}

interface SupervisorInput {
  text: string;
  judgment: SupervisorJudgment | null;
  pending: Proposal | null;
  // The last thing the agent said to the supervisor in this consultation.
  asked?: string;
  delivery: Delivery;
}

// What this turn adds to the proposal.
function readTurn(input: { text: string; judgment: SupervisorJudgment; pending: Proposal | null }) {
  const { text, judgment, pending } = input;
  const decision = judgment.decision === "none" || judgment.decision === "wait" ? null : judgment.decision;
  const needsWords = judgment.message || judgment.deadline === "other";
  const message = needsWords ? relayedMessage(text) : null;
  const deadline = judgment.deadline in deadlines ? judgment.deadline : null;
  // Changing the decision drops what was said about the previous one.
  const kept = decision && pending?.decision && decision !== pending.decision ? null : pending;
  const proposal: Proposal = {
    decision: decision ?? kept?.decision ?? null,
    deadline: deadline ?? kept?.deadline ?? null,
    message: message ?? kept?.message ?? null,
  };
  return {
    proposal,
    changed: JSON.stringify(proposal) !== JSON.stringify(pending),
    waiting: judgment.decision === "wait" && !needsWords && !deadline,
    lost: needsWords && !message,
  };
}

// `text` in the command is public. Everything the supervisor hears goes in `brief`.
export function supervisorTurn(
  call: StoredCall,
  { text, judgment, pending, asked, delivery }: SupervisorInput,
): Change {
  // A final transcript can arrive just after the decision.
  requireState(["reviewing", "approved", "declined", "resolved"].includes(call.status));
  const base = { status: call.status, actor: "supervisor" as const, kind: "supervisor_turn", text };
  if (call.status !== "reviewing") return { ...base, command: noCommand };
  const ask = (brief: string | undefined, proposal: Proposal | null): Change => ({
    ...base,
    command: { ...noCommand, brief },
    details: { delivery, judgment, proposal },
  });
  if (!judgment) return ask("No le he entendido. Repítamelo o registre su decisión en el panel.", pending);

  const { proposal, changed, waiting, lost } = readTurn({ text, judgment, pending });
  const unclear = "No le he entendido del todo. Dígame el plazo, o el recado empezando por: dile que.";
  // Say it once and stay quiet while they look. A later yes must hear the read-back again.
  if (waiting) return ask(asked === WAITING ? undefined : WAITING, proposal);
  if (lost) return ask(unclear, proposal);
  if (!proposal.decision) return ask("Cuando pueda, dígame si autoriza la conciliación.", proposal);
  if (!changed && judgment.answer === "no") return ask("De acuerdo. ¿Qué quiere que le diga al cliente?", null);
  if (!changed && judgment.adds) return ask(unclear, proposal);
  // A yes counts only right after hearing, in full, the exact words the caller will hear.
  const line = readBack(call, proposal);
  if (asked !== line || judgment.answer !== "yes" || delivery !== "played") return ask(line, proposal);
  return {
    ...base,
    status: proposal.decision,
    kind: `review_${proposal.decision}`,
    reviewDecision: proposal.decision,
    command: { type: "none", text: reviewReply(call, proposal), brief: "Gracias. Se lo digo ahora." },
    details: { delivery, judgment, proposal },
  };
}

export interface CallerDecision {
  kind: string;
  status: StoredCall["status"];
  command: VoiceCommand;
  lines: readonly string[];
  ticket?: { description: string; urgent: boolean };
}

function transferTo(destination: "sales" | "operator", lines: readonly string[]): CallerDecision {
  return {
    kind: "transfer_requested",
    status: "transferring",
    command: { type: "transfer", text: "", destination },
    lines,
  };
}

function openQuestion(call: StoredCall, { consultFailed, reviewed }: { consultFailed?: boolean; reviewed?: string }) {
  if (reviewed) return scenarios.insurance.reviewed;
  if (consultFailed) return scenarios.insurance.pending;
  return scenarios[call.scenario].clarify;
}

function receiptDecision(
  call: StoredCall,
  { judgment, fallback, reviewed }: { judgment: Judgment; fallback: CallerDecision; reviewed?: string },
): CallerDecision {
  if (!call.caseFile || judgment.intent !== "receipt") return fallback;
  if (judgment.confidence < MIN_CONSULT_CONFIDENCE) return fallback;
  if (reviewed) return { ...fallback, kind: "review_recalled", lines: [reviewed.replace(THANKS, "")] };
  const { customer, policy, receipt, amount } = call.caseFile;
  const brief = `Tengo en espera a ${customer}, póliza ${policy}. Solicita conciliar el recibo ${receipt} por ${amount}. ¿Autoriza la conciliación? Dígame qué le respondo, o regístrelo en el panel.`;
  return {
    kind: "consult_requested",
    status: "consulting",
    command: { type: "consult", text: "", brief },
    lines: scenarios.insurance.consult,
  };
}

// `previousKind` is the decision the caller heard just before this turn, `reviewed` the outcome they were told.
export function callerDecision(
  call: StoredCall,
  {
    judgment,
    previousKind,
    consultFailed,
    reviewed,
    text,
    history,
  }: {
    judgment: Judgment | null;
    previousKind?: string;
    consultFailed?: boolean;
    reviewed?: string;
    text: string;
    history: VoiceEvent[];
  },
): CallerDecision {
  requireState(call.status === "active" || call.status === "resolved");
  // A second miss in a row offers a person instead of repeating the question.
  const missed = ["clarify", "guard", "judgment_failed", "describe_requested", "which_date"].includes(
    previousKind ?? "",
  );
  const result = {
    kind: missed ? "offer_person" : "clarify",
    status: call.status,
    command: { type: "speak" as const, text: "" },
    lines: missed ? [personLines.offer] : openQuestion(call, { consultFailed, reviewed }),
  };
  if (!judgment) {
    // Without judgments the caller cannot accept an offer either.
    if (previousKind === "judgment_failed") return transferTo("operator", [personLines.transfer]);
    return { ...result, kind: "judgment_failed", lines: ["No he podido interpretar su petición. ¿Puede repetirla?"] };
  }
  if (judgment.injection >= MAX_INJECTION) return { ...result, kind: "guard" };
  if (judgment.intent === "goodbye" && judgment.confidence >= MIN_INTENT_CONFIDENCE.end_call) {
    return {
      kind: "end_requested",
      status: "ending",
      command: { type: "end", text: "" },
      lines: ["Gracias por llamar. Hasta luego."],
    };
  }
  if (judgment.intent === "human" && judgment.confidence >= MIN_INTENT_CONFIDENCE.transfer && !judgment.urgent)
    return transferTo("operator", [personLines.transfer]);
  if (isAcm(call)) return supportDecision(call, { judgment, fallback: result, text, history });
  if (judgment.confidence < MIN_INTENT_CONFIDENCE.transfer) return result;
  if (call.scenario === "receptionist" && judgment.intent === "sales")
    return transferTo("sales", scenarios.receptionist.transfer);
  return receiptDecision(call, { judgment, fallback: result, reviewed });
}
