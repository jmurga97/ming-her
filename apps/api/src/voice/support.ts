import { clinicFile, personLines, scenarios } from "./scenarios";
import { MIN_INTENT_CONFIDENCE } from "../agent/policy";

import type { StoredCall, VoiceEvent } from "./contracts";
import type { Judgment } from "./models";
import type { CallerDecision } from "./policy";

export const isAcm = (call: StoredCall) => call.scenario === "clinic" || call.scenario === "staff";

type Input = { judgment: Judgment; fallback: CallerDecision; text: string; history: VoiceEvent[] };

// Everything the person said about this problem since the agent asked them to describe it.
function report(history: VoiceEvent[], text: string): string {
  const callers = history.filter((event) => event.actor === "caller");
  const start = callers.findLastIndex((event) => event.kind !== "describe_requested") + 1;
  return [...callers.slice(start).map((event) => event.text), text].join(" ");
}

// Asks for the missing detail once. If the next answer does not give it either, a person is offered.
function askOnce({ history, fallback }: Input, question: { kind: string; lines: readonly string[] }): CallerDecision {
  const previous = history.findLast((event) => event.actor === "caller");
  return previous?.kind === question.kind
    ? { ...fallback, kind: "offer_person", lines: [personLines.offer] }
    : { ...fallback, ...question };
}

function problem(call: StoredCall, input: Input): CallerDecision {
  const { judgment, fallback, text, history } = input;
  const { clinic } = scenarios;
  const ticket = { description: report(history, text), urgent: Boolean(judgment.urgent) };
  // Danger does not wait for a full description or for more certainty about the intent.
  if (judgment.urgent)
    return {
      kind: "urgent_transfer",
      status: "transferring",
      command: { type: "transfer", text: "", destination: "operator" },
      lines: clinic.urgent,
      ticket,
    };
  if (judgment.confidence < MIN_INTENT_CONFIDENCE.leave_message) return fallback;
  if (!judgment.described) return askOnce(input, { kind: "describe_requested", lines: clinic.describe });
  // ponytail: the event is the ticket. Send it to ACM's help desk once we know which one they use.
  return { ...fallback, kind: "problem_noted", status: call.status, lines: clinic.noted, ticket };
}

/** The two ACM lines. Policy has already dealt with injection, goodbyes and asking for a person. */
export function supportDecision(call: StoredCall, input: Input): CallerDecision {
  const { judgment, fallback, history } = input;
  if (call.scenario !== "clinic" && call.scenario !== "staff") return fallback;
  if (judgment.urgent || judgment.intent === "problem") return problem(call, input);
  // Reading something out is low risk: a wrong guess costs a sentence.
  if (judgment.confidence < MIN_INTENT_CONFIDENCE.info) return fallback;
  switch (judgment.intent) {
    case "question":
      return {
        kind: "lookup_requested",
        status: "looking_up",
        command: { type: "lookup", text: "" },
        lines: scenarios[call.scenario].lookup,
      };
    case "dates": {
      const line = clinicFile.dates[judgment.date ?? ""];
      if (!line) return askOnce(input, { kind: "which_date", lines: scenarios.clinic.whichDate });
      return { ...fallback, kind: "date_given", lines: [line] };
    }
    case "problem_status": {
      const noted = history.some((event) => event.kind === "problem_noted");
      return {
        ...fallback,
        kind: "problem_status",
        lines: [noted ? scenarios.clinic.pendingReport : clinicFile.openProblem],
      };
    }
    default:
      return fallback;
  }
}

export const LOOKUP_FAILED = `No he podido consultarlo ahora. ${personLines.offer}`;
