import { Button, Field, InlineMessage, Select, Textarea } from "@jmurga97/components";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { dashboardQuery, saveSettings } from "~/lib/voice";

import { publicScenarios } from "./labels";

import type { Settings } from "~/lib/voice";

export function CallSettings({ settings }: { settings: Settings }) {
  const [scenario, setScenario] = useState(settings.scenario);
  const [reactorPrompt, setPrompt] = useState(settings.reactorPrompt);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: ({ settings: saved }) => {
      // The version describes what the Worker sent, not this edit: without it the next poll gets everything.
      client.setQueryData(dashboardQuery.queryKey, (old) => old && { ...old, settings: saved, version: undefined });
      void client.invalidateQueries({ queryKey: dashboardQuery.queryKey });
    },
  });
  const dirty = scenario !== settings.scenario || reactorPrompt !== settings.reactorPrompt;
  return (
    <form
      className="ming-stack ming-page--narrow"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ scenario, reactorPrompt: reactorPrompt.trim() });
      }}
    >
      <Field label="Escenario de la extensión 7000">
        <Select
          ariaLabel="Escenario de la extensión 7000"
          value={scenario}
          options={publicScenarios.map(([id, name]) => ({ id, label: name }))}
          onValueChange={(value) => {
            if (publicScenarios.some(([id]) => id === value)) setScenario(value as Settings["scenario"]);
          }}
        />
      </Field>
      <Field
        label="Instrucciones para el redactor"
        optional
        optionalLabel="Opcional"
        hint="Déjalo vacío para usar las frases de la política."
      >
        <Textarea
          value={reactorPrompt}
          onValueChange={setPrompt}
          rows={3}
          maxLength={1000}
          placeholder="Por ejemplo, usa un tono breve y cordial."
        />
      </Field>
      {save.isError && <InlineMessage tone="error" title="No se pudo guardar" message={save.error.message} />}
      <div className="ming-cluster">
        <Button type="submit" disabled={!dirty || save.isPending}>
          {save.isPending ? "Guardando…" : "Guardar configuración"}
        </Button>
        {save.isSuccess && !dirty && <span role="status">Configuración guardada</span>}
      </div>
    </form>
  );
}
