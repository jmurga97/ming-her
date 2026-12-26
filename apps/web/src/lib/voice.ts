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
  // The Worker answers null while nothing has changed since the version this tab sent.
  queryFn: async ({ client, queryKey }) => {
    const previous = client.getQueryData<Dashboard>(queryKey);
    const next = await request<Dashboard | null>(`dashboard?since=${previous?.version ?? ""}`);
    return (next ?? previous) as Dashboard;
  },
  refetchInterval: 1000,
});

export function callQuery(id: string) {
  return queryOptions({
    queryKey: ["voice", "calls", id],
    // The Worker answers null while the call is still at the revision this tab sent.
    queryFn: async ({ client, queryKey }) => {
      const previous = client.getQueryData<CallDetail>(queryKey);
      const since = previous ? `?since=${previous.call.revision}` : "";
      const next = await request<CallDetail | null>(`calls/${encodeURIComponent(id)}${since}`);
      return (next ?? previous) as CallDetail;
    },
    refetchInterval: 1000,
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
