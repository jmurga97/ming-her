# Estado implementado y fases

Estado contrastado con el código del repositorio el 9 de diciembre de 2026 y con las notas compartidas desde otros chats. Las notas históricas describen planes que pueden haber quedado superados.

## Fase 1: laboratorio implementado

El recorrido observado en notas y reflejado en el código es:

```mermaid
flowchart LR
  caller[Micrófono del navegador] --> el[ElevenLabs Agent en la nube]
  el -->|Custom LLM: POST /chat/completions| tunnel[cloudflared efímero]
  tunnel --> worker[Worker local vía Wrangler]
  worker --> jev[TypeSafe Jev API]
  jev --> policy[Política fija en código]
  policy -->|respuesta SSE y tool opcional| el
  worker -->|registro asíncrono| d1[D1 local: tabla turns]
  ui[Inspector web] -->|tRPC; polling cada segundo| worker
```

### Componentes y responsabilidades

- **ElevenLabs Agent**: voz, STT, detección del fin de turno, interrupciones y TTS. Usa el endpoint Custom LLM del Worker. En la variante de navegador, solo ofrece `end_call`; no hay centralita ni herramienta de transferencia disponible.
- **cloudflared**: túnel temporal desde el servicio de ElevenLabs hasta el Worker local. La URL cambia al reiniciar el túnel.
- **Cloudflare Worker / Wrangler**: adapta el formato OpenAI-compatible de ElevenLabs, autentica con `LLM_SECRET`, extrae el turno actual y el último enunciado del agente, llama a Jev, aplica la política y responde por SSE.
- **Jev / TypeSafe**: una petición con cuatro preguntas: intención, departamento, señal de inyección y frustración. El modelo está fijado en `jev-1.13.0`.
- **Política**: umbrales por intención y departamento, confirmaciones para intención incierta, guarda de inyección, disculpa ante frustración y frases predefinidas. Los umbrales están comentados como iniciales y no calibrados.
- **D1 local**: la tabla `turns` registra juicios, decisión, frase, tiempos, tokens y respuesta cruda de Jev. La clave única es llamada/conversación + índice de turno; un reintento reemplaza esa fila.
- **Inspector**: consulta tRPC y muestra hasta 30 conversaciones/ejecuciones; la UI consulta cada segundo.
- **Evaluación**: las notas reportan 34 escenarios JSON, bandas de confianza y p50/p95. El script compara `outcome`; sirve como regresión de laboratorio, no como prueba estadística de rendimiento real.

El código contiene nueve etiquetas de intención (`book_appointment`, `leave_message`, `send_email`, `transfer`, `info`, `end_call`, `small_talk`, `out_of_scope`, `unclear`); una nota histórica dice diez. La lista del código es la referencia del estado actual.

Las preguntas a Jev (`apps/api/src/agent/jev.ts`) y la política (`apps/api/src/agent/policy.ts`) son código fijo para “Acme”, una recepcionista genérica en inglés con departamentos de ventas, soporte y facturación. No hay todavía plantillas, capas ni datos por organización: cambiar de negocio hoy significa editar código.

### Límites del estado actual

- `book_appointment`, `leave_message` y `send_email` son decisiones que generan frases; no hay conector que materialice esas operaciones.
- El camino `transfer_call` solo se devuelve si ElevenLabs ofreció esa herramienta. No hay un puente que ejecute una transferencia y confirme si alguien atendió.
- La tabla registra turnos, no llamadas como entidad, audio, estados de ejecución ni resultados de negocio.
- `totalMs` mide el trabajo del Worker hasta formar la respuesta; no mide STT, streaming completo ni cuándo la persona oye el audio.
- El contexto de decisión es reducido: el último turno de usuario y la última frase anterior del agente. El ID de conversación se extrae de un marcador del prompt.
- La llamada a Jev en el camino de ElevenLabs se corta a los 3 s, sin reintento: el turno se guarda con el error y la persona oye la frase de error fija.
- La configuración Wrangler apunta a D1 local con ID marcador y `remote: false`. El proyecto no está desplegado a un Cloudflare remoto según esta configuración.

## Fase 2: calidad conversacional propuesta, no implementada

La nota de fases propone añadir una ficha de organización y un directorio pequeño; elegir personas mediante una pregunta tipada; derivar el estado de la llamada desde D1; y usar Groq `gpt-oss-120b` solo para redactar dentro de límites fijados por código. La guarda, transferencias, despedidas, errores y silencios seguirían con frases fijas.

También propone verificar cada borrador con dos preguntas Noul (fidelidad y pertinencia), usar una frase fija si falla la verificación o si la redacción supera 700 ms, y registrar borrador, puntuaciones, motivo del fallback y latencias. Sus objetivos anotados son cinco llamadas de personaje sin acciones fuera de guion, no repetir frases seguidas, p95 inferior a 1,5 s y todos los escenarios superados. Son criterios propuestos, no resultados medidos.

Una nota previa ofrece una variante parecida, pero la última versión de la fase 2 es la referencia más reciente. Ninguna está en el código inspeccionado.

## Fase 3: telefonía real; dirección elegida para las pruebas de concepto

Las notas contenían dos propuestas:

1. **Extensión del laboratorio actual**: Linphone → Asterisk 22 en Podman/AudioSocket → puente Bun → agente ElevenLabs/Worker/D1. Transferencia a departamentos, retorno al agente si nadie responde tras 15 s, memoria de la misma llamada, límite de transferencias y prevención de bucles.
2. **Stack propio**: Asterisk 22 LTS con ARI y `chan_websocket` (AudioSocket como respaldo), Pipecat y `pipecat-asterisk`, Deepgram Flux, Jev fijado, Groq para redacción, ElevenLabs TTS, Python/FastAPI, Postgres y Docker Compose en una región de la UE.

**Decisión del 9 de diciembre de 2026:** las pruebas de concepto siguen la opción 2 en su núcleo: Asterisk + Pipecat, Jev como juicio central y un STT elegido por prueba en español con acento venezolano y en inglés. Python/FastAPI, Postgres y Groq siguen sin decidir; no se adoptan en bloque por venir en la misma nota.

Puntos a verificar en las pruebas:

- **Dónde vive el modelo de decisión.** Pipecat es Python; Jev + política está hoy en el Worker TypeScript. El Worker ya expone `/chat/completions` compatible con OpenAI, así que la prueba puede conectar Pipecat a ese endpoint sin reescribir la política. Medir cuánta latencia añade ese salto antes de decidir moverla.
- **Idioma del STT.** Deepgram Flux se presentó solo para inglés; comprobar si ya admite español. Si no, comparar otros STT en audio telefónico de 8 kHz con hablantes venezolanos y españoles midiendo tasa de error de palabras y latencia hasta el final del turno.
- **Detección de turno.** Pipecat, el STT o un modelo aparte pueden decidir cuándo terminó de hablar la persona. Elegir uno y registrar cuál, porque cambia qué cuenta como turno.
- **Teclado (DTMF).** Recibir tonos en Pipecat sin pasar un PIN por el STT, el LLM ni las trazas (ver [modelo de decisión](./overview.md#entrada-por-teclado-dtmf)).
- **Espera y transferencia con contexto.** Dos casos: el agente consulta a un humano mientras el cliente espera, o el cliente pasa a un humano y vuelve al agente. En ambos, el cliente queda en un puente de Asterisk con música, el humano ve un resumen y los datos del cliente, y Her retoma en el paso donde estaba. El estado (paso del flujo, datos, identidad verificada) se guarda en la base de datos, no en un historial del LLM, así que retomar es recargarlo. Asterisk ARI no resuelve la transferencia solo: la aplicación mueve los canales entre puentes. No hay documentación de Pipecat para transferencias asistidas (LiveKit tiene una tarea ya hecha que sirve de referencia); es el punto más arriesgado de la prueba. El humano necesita una pantalla mínima; el inspector actual es un punto de partida.
- **Números.** Comprar o portar números mediante un proveedor SIP (Twilio, Telnyx u otro) y enlazarlo con Asterisk por troncal SIP. En España los números exigen documentación regulatoria; comprobar plazos antes de prometer el alta desde la plataforma.

Otras notas plantean una centralita gestionada o SIP directo para clientes SMB, de modo que Asterisk no tendría que ser obligatorio para todas las instalaciones.

## Antes de presentar un éxito

El objetivo de producto recomendado en las notas es completar un caso de punta a punta con agenda simulada: confirmar los datos, aceptar una corrección, evitar duplicados, comprobar el resultado y decir fielmente qué pasó. Después se medirían transferencia fallida, español y redacción guiada. El criterio de una demo de voz/agenda todavía necesita confirmación del usuario.
