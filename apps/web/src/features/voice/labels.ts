import type { Settings } from "~/lib/voice";

export const scenarios: Record<Settings["scenario"], string> = {
  insurance: "Cobros de seguros",
  receptionist: "Recepción de ventas",
  clinic: "Soporte a clínicas (ACM)",
  staff: "Línea interna (ACM)",
};

// 7000 answers anyone, so it cannot run the staff line. That one is 7001.
export const publicScenarios = Object.entries(scenarios).filter(([id]) => id !== "staff");

const labels: Record<string, string> = {
  opened: "Saludo",
  guard: "Intento de cambiar las reglas",
  consult_failed: "Consulta sin respuesta",
  review_recalled: "Respuesta repetida",
  end_requested: "Despedida",
  speak: "Hablar",
  consult: "Consultar al supervisor",
  transfer: "Transferir",
  lookup: "Consultar Ming Brain",
  end: "Terminar la llamada",
  none: "Ninguna",
  sales: "Ventas",
  active: "En conversación",
  consulting: "Contactando con supervisión",
  reviewing: "Pendiente de decisión",
  approved: "Tramitación autorizada",
  declined: "Tramitación rechazada",
  resolved: "Consulta resuelta",
  ended: "Llamada finalizada",
  transferred: "Transferencia atendida",
  transferring: "Transfiriendo la llamada",
  failed: "Fallo en la llamada",
  ending: "Despidiéndose",
  consult_requested: "Consulta solicitada",
  transfer_requested: "Transferencia solicitada",
  looking_up: "Consultando Ming Brain",
  lookup_requested: "Consulta a Ming Brain",
  lookup_failed: "Consulta sin resultado",
  answered: "Respuesta con datos",
  date_given: "Fecha informada",
  which_date: "Falta saber qué fecha",
  describe_requested: "Faltan datos del problema",
  problem_noted: "Problema anotado",
  problem_status: "Estado de un problema",
  urgent_transfer: "Urgencia pasada a una persona",
  clarify: "Aclaración",
  offer_person: "Oferta de pasar con una persona",
  judgment_failed: "Petición sin interpretar",
  silence: "Silencio del cliente",
  transfer_failed: "Transferencia fallida",
  review_approved: "Justificante autorizado",
  review_declined: "Justificante rechazado",
  operator: "Mesa de supervisión",
  pbx: "Centralita",
  held: "Música en espera",
  resumed: "Conversación retomada",
  supervisor_contacted: "Supervisor en línea",
  supervisor_turn: "Respuesta del supervisor",
  caller: "Cliente",
  agent: "Agente",
  supervisor: "Supervisor",
  media: "Telefonía",
  policy: "Política",
  system: "Sistema",
};

export function label(value: string) {
  return labels[value] ?? value.replaceAll("_", " ");
}

// Shared because building a formatter costs far more than using it, and the log formats a time per row.
const callTimeFormat = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function callTime(ms: number) {
  return callTimeFormat.format(ms);
}
