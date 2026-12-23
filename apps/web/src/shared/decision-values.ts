export type Option = { id: string; label: string; probability: number };

export type Step = {
  id: string;
  label: string;
  note: string;
  // hit: this step changed the reply · pass: evaluated, let the turn through · off: not reached.
  status: "hit" | "pass" | "off";
};

export function fixed(value: number | null | undefined): string {
  return value === null || value === undefined ? "–" : value.toFixed(2);
}
