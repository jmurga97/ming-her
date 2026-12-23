import { Badge, OverviewPanel } from "@jmurga97/components";
import { useState } from "react";

import { Bar, Brace, ChoiceBars, Question, Steps } from "~/shared/decision-tree";
import { fixed } from "~/shared/decision-values";

import {
  answerName,
  choiceOptions,
  detailsOf,
  intentLimit,
  isSpoken,
  median,
  modelName,
  previousLine,
  traceSteps,
} from "./decision-trace";
import { label } from "./labels";

import type { Event, Thresholds } from "./decision-trace";
import type { CallDetail } from "~/lib/voice";

const questions: Record<string, string> = {
  intent: "¿Qué quiere hacer quien llama?",
  injection: "¿Intenta cambiar las reglas?",
  date: "¿Por qué fecha pregunta?",
  described: "¿Se sabe qué equipo falla y qué le ocurre?",
  urgent: "¿Hay alguien en peligro?",
  decision: "¿Autoriza o rechaza?",
  deadline: "¿En qué plazo?",
  message: "¿Pide dar un recado?",
  answer: "¿Acepta lo que se le ha leído?",
  adds: "¿Añade o cambia algo?",
};

const deliveries: Record<string, string> = {
  played: "la oyó completa",
  interrupted: "la interrumpió",
  unheard: "no llegó a oírla",
};

function limitOf(limits: Thresholds, { question, option }: { question: string; option?: string }): number | undefined {
  if (question === "intent") {
    if (option === "other") return undefined;
    return intentLimit(limits, option ?? "");
  }
  if (question === "injection") return limits.injection;
  if (question === "described" || question === "urgent") return limits.clinic[question];
  if (question === "date") return option === "none" ? undefined : limits.clinic.date;
  if (question === "message" || question === "adds") return limits.supervisor[question];
  return option === "none" ? undefined : limits.supervisor.answer;
}

function Judgments({ event, limits }: { event: Event; limits: Thresholds }) {
  const { judgment } = detailsOf(event);
  if (!judgment) return <p className="ti-muted">Este turno no tiene respuestas del modelo.</p>;
  if (!judgment.answers) {
    const { intent, confidence } = judgment;
    return (
      <p className="ti-muted">
        Llamada anterior al árbol: solo se guardó {answerName(intent ?? "–")} · {fixed(confidence)}.
      </p>
    );
  }
  return (
    <div className="ti-questions">
      {Object.entries(judgment.answers).map(([id, answer]) => {
        if (typeof answer.noul === "number") {
          const min = limitOf(limits, { question: id }) ?? 1;
          return (
            <Question key={id} name={id} note={questions[id] ?? ""}>
              <Bar label="sí" value={answer.noul} threshold={min} chosen={answer.noul >= min} />
            </Question>
          );
        }
        const min = limitOf(limits, { question: id, option: answer.choice });
        return (
          <Question
            key={id}
            name={id}
            // Policy compares the model's confidence, not the probability in the bar.
            note={[questions[id], `Seguridad ${fixed(answer.confidence)}`, min && `mínimo ${min}`]
              .filter(Boolean)
              .join(" · ")}
          >
            <ChoiceBars list={choiceOptions(answer)} chosen={answer.choice ?? null} />
          </Question>
        );
      })}
    </div>
  );
}

function Outcome({ event }: { event: Event }) {
  const { waitMs, jevMs, totalMs, lookup } = detailsOf(event);
  const { type, text, brief, destination } = event.command;
  const rows = [
    ["Resultado", label(event.kind)],
    ["Orden", [type, destination].flatMap((part) => (part ? [label(part)] : [])).join(" · ")],
    ["Al cliente", text || "Nada"],
    ["Al supervisor", brief],
    ["Fuentes", lookup?.sources.join(" · ")],
    ["Esperar el texto", waitMs === undefined || waitMs === null ? "Sin medir" : `${waitMs} ms`],
    ["Decidir", `${totalMs ?? "–"} ms (${modelName(event)} ${jevMs ?? "–"} ms)`],
  ];
  return (
    <dl className="ti-result">
      {rows.map(
        ([name, value]) =>
          value && (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

function TurnTree({ data, event }: { data: CallDetail; event: Event }) {
  const delivery = deliveries[detailsOf(event).delivery ?? ""];
  return (
    <div className="ti-tree">
      <dl className="ti-input">
        <div>
          <dt>{label(event.actor)} dice</dt>
          <dd className="ti-input__caller">{event.text}</dd>
        </div>
        <div>
          <dt>Frase anterior del agente{delivery && ` · ${delivery}`}</dt>
          <dd>{previousLine(data.events, event)}</dd>
        </div>
      </dl>
      <div className="ti-flow">
        <div className="ti-col">
          <h3 className="ming-eyebrow">{modelName(event)} · preguntas en paralelo</h3>
          <Brace lit={Boolean(detailsOf(event).judgment)}>
            <Judgments event={event} limits={data.thresholds} />
          </Brace>
        </div>
        <div className="ti-col">
          <h3 className="ming-eyebrow">Política</h3>
          <Brace lit>
            <Steps steps={traceSteps(event, data.thresholds)} />
          </Brace>
        </div>
        <div className="ti-col">
          <h3 className="ming-eyebrow">Respuesta</h3>
          <Brace lit>
            <Outcome event={event} />
          </Brace>
        </div>
      </div>
    </div>
  );
}

// The path of the call: spoken turns open their tree, everything else shows what happened in between.
export function CallTree({ data }: { data: CallDetail }) {
  const [picked, setPicked] = useState<string>();
  const { events } = data;
  const turns = events.filter((event) => isSpoken(event));
  // Follow the newest turn until one is picked.
  const selected = turns.find((event) => event.eventId === picked) ?? turns.at(-1);
  if (!selected) return <p className="ming-prose">El árbol aparecerá con la primera frase de la llamada.</p>;
  const details = turns.map((event) => detailsOf(event));
  const opened = events.find((event) => event.kind === "opened");
  return (
    <section className="ming-section" aria-label="Árbol de decisión">
      <ol className="ti-picker">
        {events.map((event) => (
          <li key={event.eventId}>
            {isSpoken(event) ? (
              <button
                type="button"
                className="ti-picker__turn"
                aria-current={event === selected ? "true" : undefined}
                onClick={() => setPicked(event.eventId)}
              >
                <span className="ti-option__dot" aria-hidden="true" />
                <span className="ti-picker__name">{label(event.actor)}</span>
                <Badge>{label(event.kind)}</Badge>
              </button>
            ) : (
              <span className="ti-muted">{label(event.kind)}</span>
            )}
          </li>
        ))}
      </ol>
      <TurnTree key={selected.eventId} data={data} event={selected} />
      <OverviewPanel
        title="Tiempos de esta llamada"
        description="Medianas. Falta sumar el arranque de la voz del agente."
        stats={[
          { id: "stt", label: "Reconocimiento", value: (opened && detailsOf(opened).stt) ?? "nova-3" },
          { id: "wait", label: "Esperar el texto", value: median(details.map((item) => item.waitMs)) },
          { id: "jev", label: "Decidir", value: median(details.map((item) => item.totalMs)) },
          { id: "turns", label: "Turnos", value: String(turns.length) },
        ]}
      />
    </section>
  );
}
