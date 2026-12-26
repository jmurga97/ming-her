import { queryOptions } from "@tanstack/react-query";

import type { CallDetail, Dashboard, Settings } from "@ming-her/api/voice";

export type { CallDetail, Dashboard, Settings } from "@ming-her/api/voice";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/voice/${path}`, init);
  if (!response.ok) {
    if (response.status === 409) throw new Error("La llamada ha cambiado. Consulta el estado actual.");
    throw new Error(`La API de voz devolvió el código ${response.status}.`);
  }
  return response.json() as Promise<T>;
}

export const dashboardQuery = queryOptions({
  queryKey: ["voice", "dashboard"],
  queryFn: () => request<Dashboard>("dashboard"),
  refetchInterval: 1000,
});

// The Worker refuses every change to a call in one of these states, so there is nothing left to poll for.
const FINISHED: ReadonlySet<CallDetail["call"]["status"]> = new Set(["ended", "failed", "transferred"]);

export function callQuery(id: string) {
  return queryOptions({
    queryKey: ["voice", "calls", id],
    queryFn: () => request<CallDetail>(`calls/${encodeURIComponent(id)}`),
    refetchInterval: (query) => (query.state.data && FINISHED.has(query.state.data.call.status) ? false : 1000),
  });
}

export function saveSettings(settings: Settings) {
  return request<{ settings: Settings }>("settings", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(settings),
  });
}

export function reviewReceipt(review: {
  id: string;
  eventId: string;
  reviewRequestId: string;
  decision: "approved" | "declined";
  note: string;
}) {
  const { id, ...body } = review;
  return request(`calls/${encodeURIComponent(id)}/review`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
