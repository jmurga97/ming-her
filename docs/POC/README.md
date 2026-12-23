# POC 2 · Agente de voz con supervisión humana

**Objetivo de la demo.** Desde un teléfono SIP, una persona llama al 7000. En seguros, espera con música mientras el agente consulta en privado al supervisor. El supervisor escucha el caso, ve el expediente y decide de viva voz o en el panel. El agente vuelve al cliente con esa decisión. En recepción, la misma extensión conecta al cliente con ventas y el agente deja de intervenir. En ambos recorridos se puede reconstruir qué pidió la política y qué llegó a ocurrir.

## Por dónde empezar

Para probarlo desde un teléfono, sigue [Tu primera llamada al 7000](primera-llamada.md). Los escenarios de soporte a clínicas y de línea interna, con Ming Brain, están en [ACM](acm.md).

1. Leer [el plan por fases](fases.md). Empezar por la **fase 0** en el checkout que se vaya a usar. Este plan se escribió con cambios locales en curso. Confirmar qué archivos llegaron a ese checkout.
2. Mantener a mano [los contratos y la política](contratos-y-politica.md) al modificar las reglas, el adaptador telefónico o el panel.
3. Ejecutar [la matriz de aceptación](pruebas-y-medicion.md) para cerrar cada tramo. La [guía de telefonía](../../infra/asterisk/README.md) contiene el alta de los teléfonos, los comandos de Compose y el diagnóstico de red.
4. Repetir las [pruebas locales con Asterisk](pruebas-y-medicion.md#pruebas-con-asterisk-real-y-canales-internos). El siguiente ensayo con personas es la llamada **1001 → 1002**, antes de llamar al agente. El [TODO de clientes SIP](TODO-SIP.md) recoge los pasos y la evidencia que hay que escuchar.

## Verificación local del 10 de diciembre de 2026

- **Centralita y medios.** El POC pasó de Asterisk 22.9.0 a **Asterisk 24 LTS**. La imagen instala la rama 24 desde Fedora 45 y copia las pistas de espera de Alpine. La versión verificada, **24.0.0**, cargó los endpoints 1001–1003 y cinco pistas. Dos canales Local en el 7000 intercambiaron tonos de 500 y 1000 Hz en sentidos opuestos. Tras el cuelgue quedaron cero canales y puentes.
- **Seguros y recepción en 24.0.0.** En D1 temporal, la llamada `local-insurance-92f916a8-a1fd-4f2b-b975-383e4f754f0b` recorrió `consult_requested → held → supervisor_contacted → review_approved → resumed → end_requested → ended`. La llamada `local-receptionist-488112f6-0bc8-4cbc-ae27-37c88439ce55` recorrió `transfer_requested → transferred`. Asterisk, Pipecat, Jev y el Worker se ejecutaron de verdad. Los extremos de llamada eran canales Local, la transcripción siguió un guion y la síntesis generó silencio.
- **Mesa de supervisión.** Chrome envió un clic de una consulta caducada durante la siguiente revisión de la misma llamada. El Worker devolvió 409. La ficha vigente permitió aprobar después de un turno privado. La nota de la primera consulta quedó fuera de la decisión.
- **Pendiente con equipo.** Registrar clientes SIP y escuchar ambos escenarios, incluidos la música, el resumen privado y la conversación con ventas. Para voz real faltan las credenciales de Deepgram, las de ElevenLabs y una voz de esa cuenta.

## Estado de partida del 9 de diciembre de 2026

| Tramo                   | Evidencia disponible en este checkout                                                                                                                                                                                           | Comprobación pendiente                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primer POC              | Inspector en `/`, endpoint de ElevenLabs, cliente Jev y política existentes. El smoke web → tRPC → Drizzle → D1 pasó.                                                                                                           | Mantener esta regresión en cada entrega.                                                                                                                |
| Control del segundo POC | Hay Worker, esquema, migración `0002_voice_calls`, dos políticas y auditoría. La prueba con D1 temporal recorrió aprobación, rechazo, reintentos, concurrencia y transferencia.                                                 | Contrastar los estados en D1 con lo que oyen los participantes.                                                                                         |
| Jev y panel             | Dos peticiones españolas al Jev real produjeron `receipt` y `sales`. En el navegador se revisó el expediente ficticio, se autorizó y se guardó otro escenario. Los eventos telefónicos de ese ensayo se suministraron por HTTP. | Evaluar expresiones ambiguas, pausas, acentos y errores de STT con el teléfono.                                                                         |
| Redactor                | Existe el adaptador opcional a Workers AI, con verificación de las aclaraciones y retorno a plantilla. Las pruebas usaron respuestas simuladas.                                                                                 | Una prueba con credenciales reales si se quiere evaluar la redacción en vivo.                                                                           |
| Medio y telefonía       | Existen la app Python, el dialplan, los Dockerfiles y Compose. Se validó el manifiesto y se revisaron módulos y música del paquete Alpine. Se ejercitó Pipecat con PCM y transcripción de prueba.                               | Construir y arrancar en Docker. Verificar Asterisk, Deepgram y ElevenLabs reales, aislamiento acústico, retorno, transferencia y liberación de canales. |

La cobertura alcanzada por cada prueba importa. Un clic registrado demuestra la decisión humana. La confirmación de Asterisk demuestra una operación de centralita. Que el cliente haya entendido el mensaje se evalúa escuchando la llamada.

## Reparto de responsabilidades

| Pieza                      | Punto de entrada                                                                                                                                        | Responsabilidad                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| PJSIP y Asterisk           | [Compose](../../compose.yaml), [dialplan](../../infra/asterisk/config/extensions.conf)                                                                  | Registro SIP, canales, música, puentes y destino autorizado de ventas.                                             |
| Aplicación ARI y Pipecat   | [main.py](../../apps/voice/main.py), [calls.py](../../apps/voice/calls.py), [speech.py](../../apps/voice/speech.py)                                     | Convertir audio en turnos, ejecutar comandos, mantener separados los interlocutores y confirmar los efectos.       |
| Proveedores de voz         | [providers.py](../../apps/voice/providers.py)                                                                                                           | Entregar un procesador de STT y producir un flujo de PCM para TTS.                                                 |
| Juicios, reglas y lenguaje | [models.ts](../../apps/api/src/voice/models.ts), [scenarios.ts](../../apps/api/src/voice/scenarios.ts), [policy.ts](../../apps/api/src/voice/policy.ts) | Jev interpreta, la política elige el comando y el redactor aporta la locución dentro de los límites del escenario. |
| Estado y auditoría         | [HTTP](../../apps/api/src/voice/http.ts), [persistencia](../../apps/api/src/voice/store.ts), [esquema](../../packages/db/src/schema/voice.ts)           | Fijar el escenario al abrir la llamada, aplicar transiciones atómicas, conservar turnos y contar eventos.          |
| Mesa de supervisión        | [ruta /voz](../../apps/web/src/app/routes/voz.tsx), [pantalla](../../apps/web/src/features/voice/voice-desk.tsx)                                        | Elegir el escenario de la siguiente llamada, revisar expedientes, autorizar o rechazar y consultar actividad.      |

**Decisiones de alcance.** Datos ficticios, una organización y una LAN de pruebas. El primer escenario representa cobros de un seguro de hogar en España. El segundo usa una extensión local de ventas que puede apuntar a una centralita vecina. Las extensiones permiten ensayar sin número público. CRM, MCP, compra de números, autenticación de producto y despliegue de producción quedan para solicitudes posteriores.

## Entrega entre agentes

Tomar **una fase por encargo**. Entregar los archivos tocados, los comandos ejecutados, el resultado observado, qué componentes eran reales o simulados, y el primer paso que queda pendiente. Si falta un dispositivo o una credencial, indicar exactamente qué caso impide probar y continuar con los casos independientes. El [glosario](../../CONTEXT.md) y las [decisiones históricas](../minger/implementation-status.md) explican los términos y las propuestas anteriores.
