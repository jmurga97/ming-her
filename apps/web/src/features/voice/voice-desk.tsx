import { AppShell, InlineMessage, ResourceTable, SidebarNav, StatusText } from "@jmurga97/components";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dashboardQuery } from "~/lib/voice";

import { VoiceCall } from "./call-detail";
import { CallSettings } from "./call-settings";
import { callTime, label, scenarios } from "./labels";

import type { CallView } from "./call-detail";
import type { Dashboard } from "~/lib/voice";

import "./voice.css";

function Entry({ data }: { data: Dashboard }) {
  return (
    <>
      <header className="ming-page-header">
        <div className="ming-page-header__title">
          <h1>Entrada de llamadas</h1>
          <p>
            Marca 7000 desde el teléfono SIP. La línea interna es la 7001, solo desde los teléfonos de la empresa. Cada
            llamada conserva el escenario con el que empezó.
          </p>
        </div>
      </header>
      <CallSettings key={JSON.stringify(data.settings)} settings={data.settings} />
      <section className="ming-section">
        <h2 className="ming-section__title">Actividad acumulada</h2>
        <ResourceTable
          ariaLabel="Recuento de eventos registrados en D1"
          rows={data.counts}
          density="compact"
          getRowId={(row) => row.kind}
          emptyState="Aún no se han registrado eventos. Llama a la extensión 7000 para empezar."
          columns={[
            { id: "kind", header: "Evento", render: (row) => label(row.kind) },
            { id: "count", header: "Total", render: (row) => row.count, align: "end" },
          ]}
        />
      </section>
    </>
  );
}

const narrow = "(max-width: 56rem)";

export function VoiceDesk() {
  const [navOpen, setNavOpen] = useState(() => !window.matchMedia(narrow).matches);
  const [selection, setSelection] = useState<string>();
  const [view, setView] = useState<CallView>("log");
  const query = useQuery(dashboardQuery);
  const data = query.data;
  const calls = data?.calls ?? [];
  const waiting = calls.find((call) => call.status === "reviewing" || call.status === "consulting");
  const selected = selection ?? waiting?.id ?? calls[0]?.id ?? "entry";
  const entry = selected === "entry";
  const items = calls.map((call) => ({
    id: call.id,
    label: `${scenarios[call.scenario]} · ${callTime(call.createdAt)}`,
    description: label(call.status),
    current: selected === call.id,
  }));
  function navigate(id: string) {
    setSelection(id);
    if (window.matchMedia(narrow).matches) setNavOpen(false);
  }
  return (
    <AppShell
      open={navOpen}
      onOpenChange={setNavOpen}
      navigationLabel="Mesa de supervisión"
      navigation={
        <SidebarNav
          ariaLabel="Llamadas y configuración"
          header={<strong>Mesa de supervisión</strong>}
          items={[{ id: "entry", label: "Entrada y actividad", current: entry }, ...items]}
          onNavigate={navigate}
          footer={
            <a className="voice-link" href="/">
              Inspector del primer POC
            </a>
          }
        />
      }
      header={
        <nav aria-label="Ruta de navegación">
          <ol className="ming-breadcrumb">
            <li>Laboratorio de voz</li>
            <li aria-current="page">{entry ? "Entrada" : "Llamada"}</li>
          </ol>
        </nav>
      }
    >
      <div className="ming-page voice-desk" onFocusCapture={() => setSelection(selected)}>
        {query.isError && (
          <InlineMessage
            tone="error"
            title="No se pudo actualizar la mesa"
            message="Comprueba que el Worker esté activo y que las migraciones locales estén aplicadas."
          />
        )}
        {query.isPending && <StatusText label="Cargando mesa de supervisión" />}
        {data &&
          (entry ? (
            <Entry data={data} />
          ) : (
            <VoiceCall key={selected} id={selected} view={view} onViewChange={setView} />
          ))}
      </div>
    </AppShell>
  );
}
