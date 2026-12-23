import { fixed } from "./decision-values";

import type { Option, Step } from "./decision-values";
import type { ReactNode } from "react";

import "./decision-tree.css";

const STEP_STATUS = { hit: " (cambió la respuesta)", pass: " (superado)", off: " (no aplica)" } as const;

export function Brace({ lit, children }: { lit: boolean; children: ReactNode }) {
  return (
    <div className="ti-brace" data-lit={lit}>
      <span className="ti-brace__mark" aria-hidden="true" />
      {children}
    </div>
  );
}

// One option row: probability bar, the threshold tick where one applies, and the signal dot when chosen.
export function Bar({
  label,
  value,
  max = 1,
  threshold,
  chosen,
}: {
  label: string;
  value: number;
  max?: number;
  threshold?: number;
  chosen: boolean;
}) {
  return (
    <li className="ti-option" data-chosen={chosen}>
      <span className="ti-option__dot" aria-hidden="true" />
      <span className="ti-option__label">
        {label}
        {chosen && <span className="ming-visually-hidden"> (elegida)</span>}
      </span>
      <span className="ti-bar" aria-hidden="true">
        <span className="ti-bar__fill" style={{ inlineSize: `${Math.min(value / max, 1) * 100}%` }} />
        {threshold !== undefined && (
          <span className="ti-bar__tick" style={{ insetInlineStart: `${Math.min(threshold / max, 1) * 100}%` }} />
        )}
      </span>
      <span className="ti-option__value">
        {fixed(value)}
        {threshold !== undefined && <span className="ti-option__threshold"> / {threshold}</span>}
      </span>
    </li>
  );
}

export function Question({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="ti-question">
      <div className="ti-question__head">
        <h4>{name}</h4>
        <p>{note}</p>
      </div>
      <Brace lit>
        <ul className="ti-options">{children}</ul>
      </Brace>
    </div>
  );
}

export function ChoiceBars({
  list,
  chosen,
  threshold,
}: {
  list: Option[];
  chosen: string | null;
  threshold?: (id: string) => number | undefined;
}) {
  if (list.length === 0) return <li className="ti-option__empty">Sin probabilidades guardadas</li>;
  return list.map((option) => (
    <Bar
      key={option.id}
      label={option.label}
      value={option.probability}
      threshold={threshold?.(option.id)}
      chosen={option.id === chosen}
    />
  ));
}

export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="ti-steps">
      {steps.map((step) => (
        <li key={step.id} className="ti-step" data-status={step.status}>
          <span className="ti-option__dot" aria-hidden="true" />
          <span className="ti-step__label">
            {step.label}
            <span className="ming-visually-hidden">{STEP_STATUS[step.status]}</span>
          </span>
          <span className="ti-step__note">{step.note}</span>
        </li>
      ))}
    </ol>
  );
}
