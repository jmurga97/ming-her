# Decisiones y alternativas de Cloud

Este registro separa lo que hace el código de lo que las notas proponen para una versión futura. “Cloud” se interpreta aquí como Cloudflare, porque ese es el proveedor configurado en el repositorio; confirmar si Juan quería decir otra cosa.

## Estado actual respaldado por código

| Tema         | Estado actual                                         | Qué significa                                                                                                                                 |
| ------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| API          | Cloudflare Worker ejecutado localmente con Wrangler   | El handler compatible con ElevenLabs vive en `apps/api`; el script dev usa `--local` y loopback.                                              |
| Persistencia | Cloudflare D1 local                                   | Binding `DB`, base `ming-her-local`, ID marcador, `remote: false`; no acredita que exista una base remota.                                    |
| ORM/esquema  | Drizzle; esquema en `packages/db/src/schema/index.ts` | La tabla actual `turns` almacena decisiones/juicios por turno, no operaciones de negocio.                                                     |
| Voz          | ElevenLabs Agent consume el endpoint Custom LLM       | La voz y la detección de turnos se delegan al agente; las notas de fase 1 reportan acceso al Worker local mediante `cloudflared`.             |
| Decisión     | TypeSafe Jev `jev-1.13.0`, fijado                     | El Worker consulta una API externa; no aloja el modelo ni pesos.                                                                              |
| Redacción    | No hay un LLM de texto en la implementación actual    | La respuesta sale de la política con líneas fijas. `LLM_SECRET` es el bearer compartido con el endpoint, no evidencia de un LLM ejecutándose. |
| Secretos     | `.dev.vars` local ignorado por Git                    | El archivo contiene `JEV_API_KEY` y `LLM_SECRET`; aquí no se documentan sus valores.                                                          |
| Web/API      | tRPC público en el scaffold local                     | La web de inspección lee los registros; no hay autenticación/multitenencia en este prototipo.                                                 |
| Despliegue   | No configurado                                        | El `database_id` de Wrangler es un marcador local y no se incluye un flujo de despliegue.                                                     |

## Decisiones de implementación vigentes

1. **Usar un Worker como adaptador del protocolo Custom LLM**. El Worker traduce la petición de ElevenLabs a una consulta a Jev y a la política. Es el recorrido más pequeño que está funcionando en la fase 1.
2. **Fijar la versión de Jev**. El código usa `jev-1.13.0` para evitar cambios silenciosos por una versión flotante.
3. **Mantener la política y las herramientas en código**. La política decide si se ofrece una acción; los juicios de Jev no ejecutan por sí mismos una operación.
4. **Guardar trazas de turnos en D1 local**. Es suficiente para inspeccionar el laboratorio, pero no constituye el modelo de datos de una operación telefónica de producción.
5. **No añadir todavía autenticación, permisos ni integraciones externas al scaffold**. Esto coincide con las instrucciones del repositorio; no implica que un servicio multicliente futuro pueda operar sin controles de identidad y aislamiento.

## Principios de producto compartidos en notas

- La organización es el límite previsto para configuración, credenciales y datos; el aislamiento multitenant aún no está implementado.
- La plataforma/Worker debería conservar autoridad sobre permisos, validación y ejecución. El sistema de agenda o PBX debe confirmar el resultado real.
- Registrar por separado selección del modelo, acción solicitada, acción completada y resultado de negocio, junto con la versión de plantilla que decidió cada turno.
- Empezar con conectores simulados en el laboratorio; investigar el software real de agenda antes de prometer escrituras.
- El proveedor de voz, Jev y el redactor deberían poder sustituirse tras contratos propios si eso no aumenta el trabajo antes de validar el flujo.

## Alternativas aún abiertas

| Decisión                     | Alternativas que aparecen en las notas                                                                                | Estado                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Alojamiento de backend/datos | Worker + D1; Python/FastAPI + Postgres en región UE                                                                   | No hay decisión de producción. Worker/D1 es solo el entorno actual del laboratorio.                                           |
| Acceso telefónico            | Agente/telefonía de ElevenLabs y SIP; Asterisk para ciertos clientes; servicio gestionado sin Asterisk para casos SMB | Asterisk elegido para las pruebas de concepto (9 dic. 2026); no es todavía requisito de producción.                           |
| Números                      | Compra/portabilidad mediante Twilio, Telnyx u otro proveedor SIP; número del cliente desviado                         | Idea nueva inspirada en Aircall; sin proveedor elegido.                                                                       |
| Audio y orquestación         | ElevenLabs gestiona STT/turnos/TTS; o Pipecat + STT elegido + TTS propio                                              | Pipecat elegido para las pruebas de concepto; el STT se elige midiendo (ver fase 3).                                          |
| Canales                      | Solo voz; voz primero y luego WhatsApp, Instagram y otros bajo el mismo modelo de decisión                            | Visión omnicanal confirmada; solo voz en las pruebas de concepto.                                                             |
| Redacción                    | Frases fijas; redacción guiada por Groq y verificación Jev; voz/stack propio                                          | Aún no medido ni decidido.                                                                                                    |
| Idioma inicial               | Español (acento venezolano) e inglés en las pruebas; mercado del piloto (¿España?) sin confirmar                      | Ambos idiomas en las pruebas; sigue abierto qué variante de español exige el piloto.                                          |
| Primer experimento           | Una variante end-to-end; comparación A/B entre ElevenLabs Agent Workflows y Jev+código                                | Comparación propuesta: mismos escenarios, midiendo acciones correctas completadas, resolución, fricción y coste. No decidido. |
| Persistencia futura          | D1 como está hoy; SQLite en una nota antigua; Postgres en un stack posterior                                          | Depende de alcance, residencia y operación; no convertir la elección local en una decisión de producto.                       |

No se crean ADR todavía: las alternativas principales no han sido resueltas y no hay una decisión difícil de revertir con un trade-off confirmado. Cuando se elija una arquitectura de producción, se puede registrar un ADR con contexto, alternativas y consecuencias.
