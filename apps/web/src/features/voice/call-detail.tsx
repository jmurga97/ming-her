import { Button, Field, InlineMessage, ResourceTable, StatusText, Textarea } from "@jmurga97/components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { callQuery, reviewReceipt } from "~/lib/voice";

import { CallTree } from "./call-tree";
import { callTime, label, scenarios } from "./labels";

import type { CallDetail } from "~/lib/voice";

function ReceiptReview({ data }: { data: CallDetail }) {
  const [draft, setDraft] = useState<{ requestId: string | null; text: string }>();
  const note = draft && draft.requestId === data.reviewRequestId ? draft.text : "";
  const client = useQueryClient();
  const review = useMutation({
    mutationFn: reviewReceipt,
    onSettled: () => client.invalidateQueries({ queryKey: ["voice"] }),
  });
  const { call, caseFile } = data;
  if (!caseFile) return null;
  const fields = [
    ["Titular", caseFile.customer],
    ["Póliza", caseFile.policy],
    ["Producto", caseFile.product],
    ["Recibo", caseFile.receipt],
    ["Importe", caseFile.amount],
    ["Fecha del justificante", caseFile.paidAt],
    ["Justificante", caseFile.evidence],
  ];
  function submit(decision: "approved" | "declined") {
    if (!data.reviewRequestId) return;
    review.mutate({
      id: call.id,
      reviewRequestId: data.reviewRequestId,
      eventId: crypto.randomUUID(),
      decision,
      note: note.trim(),
    });
  }
  return (
    <section className="ming-section" aria-labelledby="case-file">
      <h2 className="ming-section__title" id="case-file">
        Expediente de prueba
      </h2>
      <dl className="voice-facts">
        {fields.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="ming-prose">
        <p>{caseFile.rule}</p>
        <p>El plazo de tramitación de la prueba es de {caseFile.etaMinutes} minutos.</p>
      </div>
      {(call.status === "consulting" || call.status === "held") && (
        <StatusText label="Esperando al supervisor en su extensión" tone="info" />
      )}
      {call.status === "reviewing" && data.reviewRequestId && (
        <div className="ming-stack ming-page--narrow">
          <Field
            label="Nota de supervisión"
            optional
            optionalLabel="Opcional"
            hint="Quedará guardada con la decisión de esta llamada."
          >
            <Textarea
              value={note}
              onValueChange={(text) => setDraft({ requestId: data.reviewRequestId, text })}
              maxLength={500}
              rows={2}
            />
          </Field>
          <div className="ming-cluster">
            <Button disabled={review.isPending || review.isSuccess} onClick={() => submit("approved")}>
              Autorizar tramitación
            </Button>
            <Button
              variant="secondary"
              disabled={review.isPending || review.isSuccess}
              onClick={() => submit("declined")}
            >
              Rechazar justificante
            </Button>
          </div>
        </div>
      )}
      {review.isError && (
        <InlineMessage tone="error" title="No se pudo registrar la decisión" message={review.error.message} />
      )}
      {call.reviewNote && <p className="ming-prose">Nota de supervisión · {call.reviewNote}</p>}
    </section>
  );
}

function CallLog({ data }: { data: CallDetail }) {
  const { events } = data;
  return (
    <>
      <ReceiptReview data={data} />
      <section className="ming-section">
        <h2 className="ming-section__title">Turnos y acciones</h2>
        <ResourceTable
          ariaLabel="Turnos y acciones de la llamada"
          rows={events}
          getRowId={(event) => event.eventId}
          density="compact"
          responsive="stacked"
          emptyState="Los eventos aparecerán cuando comience la conversación."
          columns={[
            { id: "time", header: "Hora", render: (event) => callTime(event.createdAt) },
            { id: "actor", header: "Origen", render: (event) => label(event.actor) },
            { id: "kind", header: "Evento", render: (event) => label(event.kind) },
            {
              id: "text",
              header: "Detalle",
              render: (event) => (
                <>
                  {event.text}
                  {event.command.text && event.command.text !== event.text && <p>Agente · {event.command.text}</p>}
                  {event.command.brief && <p>Al supervisor · {event.command.brief}</p>}
                  {Object.keys(event.details).length > 0 && (
                    <details>
                      <summary>Datos del evento</summary>
                      <pre>{JSON.stringify(event.details, null, 2)}</pre>
                    </details>
                  )}
                </>
              ),
            },
          ]}
        />
      </section>
    </>
  );
}

const views = { log: "Registro", tree: "Árbol de decisión" } as const;
export type CallView = keyof typeof views;

function ViewTabs({ view, onChange }: { view: CallView; onChange: (view: CallView) => void }) {
  return (
    <div className="voice-tabs" role="tablist" aria-label="Vista de la llamada">
      {(Object.keys(views) as CallView[]).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`tab-${id}`}
          aria-selected={view === id}
          aria-controls="call-view"
          tabIndex={view === id ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            const other = id === "log" ? "tree" : "log";
            onChange(other);
            document.querySelector<HTMLElement>(`#tab-${other}`)?.focus();
          }}
        >
          {views[id]}
        </button>
      ))}
    </div>
  );
}

type VoiceCallProps = { id: string; view: CallView; onViewChange: (view: CallView) => void };

export function VoiceCall({ id, view, onViewChange }: VoiceCallProps) {
  const query = useQuery(callQuery(id));
  const data = query.data;
  // The last data stays under the error: hiding it would lose an unsaved review note.
  const error = query.isError && (
    <InlineMessage tone="error" title="No se pudo leer la llamada" message={query.error.message} />
  );
  if (!data) return error || <StatusText label="Cargando llamada" />;
  const { call } = data;
  return (
    <>
      {error}
      <header className="ming-page-header">
        <div className="ming-page-header__title">
          <h1>{scenarios[call.scenario]}</h1>
          <span className="ming-data">
            {callTime(call.createdAt)} · {call.id}
          </span>
        </div>
        <StatusText tone={call.status === "reviewing" ? "warning" : "info"} label={label(call.status)} />
      </header>
      <ViewTabs view={view} onChange={onViewChange} />
      <div className="ming-stack ming-stack--loose" role="tabpanel" id="call-view" aria-labelledby={`tab-${view}`}>
        {view === "tree" ? <CallTree data={data} /> : <CallLog data={data} />}
      </div>
    </>
  );
}
