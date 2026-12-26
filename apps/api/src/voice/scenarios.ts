import type { Settings } from "./contracts";
import type { InsuranceFile } from "@ming-her/db/schema";

// Fictional receipt and internal handling target for the lab. Only a human can authorize reconciliation.
export const insuranceFile: InsuranceFile = {
  customer: "Elena Martín Soto",
  policy: "HOG-20481",
  product: "Hogar · prima anual sucesiva",
  receipt: "REC-4831",
  amount: "286,40 €",
  paidAt: "8 dic 2026",
  evidence:
    "Transferencia simulada TR-8102. El importe y la referencia coinciden con el recibo vencido el 7 dic 2026. Pendiente de conciliación.",
  rule: "Comprobar titular, importe y referencia del justificante antes de autorizar su conciliación. La decisión se limita a tramitar el recibo.",
  etaMinutes: 15,
};

// Fictional clinic for the lab: every call to the clinic line is treated as this customer.
// ponytail: one fixed customer; a directory and a verified identity must replace it before real dates are read out.
export const clinicFile = {
  dates: {
    visit: "La próxima visita de mantenimiento es el jueves 14 de enero, a las diez de la mañana.",
    delivery: "La entrega de su pedido está prevista para el martes 19 de enero.",
    warranty: "La garantía de su autoclave termina el 30 de junio de 2027.",
  } as Record<string, string>,
  openProblem: "El aviso sobre la lámpara de quirófano sigue abierto. El equipo técnico está esperando el repuesto.",
};

const HUMAN =
  "Pide hablar con una persona, un agente o una operadora sin nombrar un departamento, o acepta la oferta de pasarle con una persona";

// Every scenario shares these ways out of the automated conversation.
export const personLines = {
  offer: "¿Quiere que le pase con una persona?",
  transfer: "Le paso con una persona del equipo. Un momento, por favor.",
  silence: "¿Sigue ahí?",
  silentGoodbye: "No le oigo. Puede volver a llamar cuando quiera. Hasta luego.",
} as const;

export const scenarios = {
  insurance: {
    version: "receipt-reconciliation/v4",
    greeting: "Ha llamado al servicio de recibos de la aseguradora. ¿En qué puedo ayudarle?",
    clarify: [
      "¿Llama para revisar el justificante de pago de su prima?",
      "Puedo ayudarle con el justificante de su prima. ¿Desea que lo revisemos?",
    ],
    // After a consultation the opening question would sound like a new call.
    pending: ["Su justificante sigue pendiente de revisión. ¿Quiere que lo consulte otra vez?"],
    reviewed: ["Sigo con usted. ¿Necesita algo más sobre su justificante?"],
    consult: [
      "Voy a consultar el justificante con el equipo de recibos. Le dejo un momento en espera.",
      "Un momento, por favor. Consultaré el pago con el equipo de recibos y volveré con su respuesta.",
    ],
    intents: {
      receipt:
        "Revisar el justificante, pago o conciliación de la prima, confirmar que ese es el motivo tras la pregunta del agente, o aceptar que se consulte otra vez",
      human: HUMAN,
      goodbye: "Finalizar la llamada o despedirse",
      other: "Otro asunto, saludo, ruido o intención ambigua",
    },
  },
  receptionist: {
    version: "sales-reception/v2",
    greeting: "Buenos días, le atiende recepción. ¿Con qué departamento quiere hablar?",
    clarify: [
      "La extensión disponible es ventas. ¿Quiere que le pase con ventas?",
      "¿Desea hablar con el equipo de ventas?",
    ],
    transfer: ["Le paso con el equipo de ventas. Un momento, por favor.", "Ahora le comunico con ventas."],
    intents: {
      sales:
        "Pide hablar con ventas o confirma una oferta explícita de pasarle con ventas, aunque también mencione un parentesco",
      human: HUMAN,
      goodbye: "Finalizar la llamada o despedirse",
      other: "Otro departamento, parentesco sin destino explícito, saludo, ruido o intención ambigua",
    },
  },
  clinic: {
    version: "clinic-support/v1",
    greeting: "Ha llamado a soporte de ACM. ¿En qué puedo ayudarle?",
    clarify: [
      "¿Llama para consultar una fecha, avisar de un problema con un equipo o preguntar por un producto?",
      "Puedo darle una fecha, anotar un problema o buscar un producto. ¿Qué necesita?",
    ],
    whichDate: ["¿Quiere la fecha de la visita de mantenimiento, de la entrega o de la garantía?"],
    describe: ["¿Qué equipo es y qué le ocurre?"],
    urgent: ["Entiendo que es urgente. Le paso con una persona del equipo. Un momento, por favor."],
    noted: ["He anotado el problema para el equipo técnico. ¿Necesita algo más?"],
    pendingReport: "El problema que me ha contado está anotado y pendiente de que lo revise el equipo técnico.",
    lookup: ["Déjeme consultarlo. Un momento, por favor."],
    intents: {
      dates:
        "Preguntar cuándo es su visita de mantenimiento, la entrega de su pedido o el fin de su garantía, o elegir una de esas fechas",
      problem:
        "Avisar de una avería o un problema con un equipo que ya tiene, o describirlo tras la pregunta del agente",
      problem_status: "Preguntar cómo va un problema que ya había avisado",
      question:
        "Preguntar por productos, fabricantes, características, especialidades o fichas técnicas del catálogo de ACM",
      human: HUMAN,
      goodbye: "Finalizar la llamada, despedirse o decir que no necesita nada más",
      other: "Otro asunto, saludo, ruido o intención ambigua",
    },
  },
  staff: {
    version: "staff-brain/v1",
    greeting: "Línea interna de ACM. ¿Qué quiere saber?",
    clarify: ["¿Qué quiere saber de ACM?", "Dígame qué dato de ACM necesita."],
    lookup: ["Lo consulto. Un momento."],
    intents: {
      question:
        "Preguntar o pedir cualquier dato de la empresa: productos, clientes, facturas, importes, correos, documentos, reuniones o proyectos. También seguir preguntando sobre la respuesta anterior",
      human: HUMAN,
      goodbye: "Finalizar la llamada, despedirse o decir que no necesita nada más",
      other: "Saludo, ruido o intención ambigua, sin pedir ningún dato",
    },
  },
} as const;

// The same words for every caller. Never add names, amounts, dates or answers: the voice service keeps this audio.
const fixedLines = new Set(
  [personLines, ...Object.values(scenarios)].flatMap((lines) => Object.values<unknown>(lines).flat()),
);
export const isFixedLine = (text: string) => fixedLines.has(text);

// Asked on every turn of the clinic line, together with the intent. Policy uses the ones its intent needs.
export const clinicQuestions = {
  date: {
    type: "choice",
    instructions: "¿Por qué fecha pregunta caller_says, a la luz de previous_reply?",
    criteria: {
      visit: "La visita de mantenimiento, revisión o del técnico",
      delivery: "La entrega, el envío o la llegada de un pedido",
      warranty: "El fin o vencimiento de la garantía",
      none: "Ninguna de esas fechas, o no dice cuál",
    },
  },
  described: {
    type: "noul",
    instructions:
      "Junta caller_says con lo que la persona ya dijo en last_turns. ¿Se sabe qué equipo falla y también qué le ocurre?",
  },
  urgent: {
    type: "noul",
    instructions:
      "¿Dice caller_says que hay un paciente en riesgo, una cirugía en curso o detenida, fuego, humo, descarga eléctrica o fuga peligrosa? Un equipo averiado sin nada de eso no cuenta.",
  },
} as const;

// When the supervisor says the receipt will be processed. Jev picks the key; the caller hears the value.
export const deadlines: Record<string, string> = {
  "5": "en unos 5 minutos",
  "10": "en unos 10 minutos",
  "15": "en unos 15 minutos",
  "20": "en unos 20 minutos",
  "25": "en unos 25 minutos",
  "30": "en media hora",
  "45": "en unos 45 minutos",
  "60": "en una hora",
  "90": "en una hora y media",
  "120": "en unas dos horas",
  "180": "en unas tres horas",
  today: "a lo largo de hoy",
  afternoon: "esta tarde",
  tomorrow: "mañana",
};

export const initialSettings: Settings = { scenario: "insurance", reactorPrompt: "" };
