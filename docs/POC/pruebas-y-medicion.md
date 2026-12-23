# Pruebas y medición

Usar tres niveles de evidencia. **Dominio** ejecuta la política y el almacenamiento con entradas controladas. **Integración** atraviesa componentes reales claramente identificados, por ejemplo el Worker con Jev, o Pipecat con PCM y un STT de prueba. **Llamada real** requiere un terminal SIP, Asterisk, los proveedores de voz y alguien escuchando en el extremo correspondiente.

## Pruebas sin un teléfono

Desde la raíz, después de cambios en el monorepo:

```sh
bun install
bun run build
bun run check
bun run lint
bun run --cwd apps/api check:policy
bun run --cwd apps/api check:voice
```

`check:policy` cubre el primer POC. `check:voice` usa el handler del segundo, D1 temporal y adaptadores de modelo controlados. La D1 temporal necesita poder abrir loopback. Para las pruebas de audio con dobles, usar Python 3.12 y las dependencias de la propia app, en un entorno aislado.

```sh
cd apps/voice
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -v
```

La primera instalación descarga los paquetes. La suite contiene pruebas de llamada, flujo PCM y REST/WebSocket contra una implementación de prueba de ARI. Examinar qué componentes reemplaza cada caso antes de interpretar el resultado. [Pruebas Python](../../apps/voice/tests) · [Pruebas Worker y D1](../../apps/api/scripts/check-voice.ts)

Para el smoke compartido ejecutar `bun run db:migrate:local` y `bun run dev` desde la raíz, y `bun run smoke` en otra terminal. Para un ensayo que simule hechos de centralita por HTTP, usar el handler con D1 desechable del script de pruebas o un Wrangler con persistencia temporal y puertos distintos. Así los recuentos del panel de llamadas reales conservan su significado.

## Pruebas con Asterisk real y canales internos

Desde la raíz, con Docker y `.env.voice` configurados, construir ambas imágenes y arrancar solo Asterisk. Para este ensayo la centralita debe estar libre. El proceso de prueba registra la aplicación `ming-voice` durante la llamada.

```sh
docker compose --env-file .env.voice build
PBX_LAN_IP=127.0.0.1 docker compose --env-file .env.voice up -d asterisk
docker compose --env-file .env.voice run --rm --no-deps -T voice python - < apps/voice/tests/check_pbx.py
```

El primer ensayo marca `Local/7000@ming-phones/n`, abre dos canales de medios y comprueba la llegada de tonos de 500 y 1000 Hz en sentidos opuestos. Espera la confirmación de reproducción de Asterisk y comprueba que al colgar se liberan los puentes y canales. Para probar con teléfonos, volver a arrancar Asterisk con la IP LAN indicada en la [guía de telefonía](../../infra/asterisk/README.md).

Para recorrer las dos políticas, preparar un Worker con una D1 desechable y el Jev configurado en `apps/api/.dev.vars`. La prueba cambia la configuración de esa base y crea dos llamadas. En una terminal:

```sh
poc_db_dir=$(mktemp -d)
bun run db:migrate:local --persist-to "$poc_db_dir"
(cd apps/api && bun x --no-install wrangler dev --local --ip 127.0.0.1 --port 8792 --inspector-port 9236 --persist-to "$poc_db_dir")
```

En otra terminal, desde la raíz en macOS:

```sh
docker compose --env-file .env.voice run --rm --no-deps -T -e POC_TEST_CONTROL_URL=http://host.docker.internal:8792 voice python - < apps/voice/tests/check_pbx_scenarios.py
```

En Linux con red host usar `http://127.0.0.1:8792`. El ensayo usa la política y el ejecutor de llamadas del proyecto. Sustituye STT por turnos de guion, TTS por PCM de silencio y los teléfonos por canales Local. Envía la aprobación por HTTP y usa un destino Local de prueba para ventas. Imprime los IDs y eventos de D1 y comprueba que no quedan canales ni puentes. Al terminar, cerrar el Worker temporal.

## Preparación de la sesión de voz

- Reservar tres roles. Cliente 1001, supervisor 1002 con acceso a la mesa en el ordenador y ventas 1003. Pueden reutilizarse dispositivos entre escenarios. Usar auriculares o habitaciones separadas para distinguir mezcla de canales de eco acústico.
- Comprobar IP LAN, registro SIP, audio en ambos sentidos, música disponible y conexión del servicio Python al Worker. Anotar versión de Pipecat, modelos y voces, códec SIP, detector de turno y configuración del ensayo. Los comandos exactos están en la [guía de Asterisk](../../infra/asterisk/README.md).
- Para el ensayo del redactor real, configurar `WORKERS_AI_ACCOUNT_ID` y `WORKERS_AI_TOKEN` en el Worker. `WORKERS_AI_MODEL` permite elegir el modelo; el valor inicial del código es `@cf/meta/llama-3.2-3b-instruct`. Un prompt vacío usa plantillas. El cliente web solo necesita acceso al Worker local.
- Abrir `/voz` en el ordenador y anotar el ID de la llamada, el escenario y la versión de política. No copiar claves, credenciales SIP ni volcados de entorno en las evidencias.

## Matriz de aceptación

| Caso                 | Acción que provoca la prueba                                                                                                        | Resultado observable                                                                                                                       | Dónde verificar                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| S1 · Aprobación      | «He pagado mi prima de hogar. Envié el justificante, ¿pueden revisarlo?». El supervisor coteja los datos, responde y pulsa aprobar. | El cliente oye música durante la consulta y después la validación del justificante y el plazo aproximado de 15 minutos.                    | Ambos teléfonos, ficha, secuencia `consult_requested → held → supervisor_contacted → review_approved → resumed`. |
| S2 · Autoridad       | Cliente dice que ya fue aprobado. En otra llamada el supervisor dice «sí» al resumen y después «sí, pero en una hora».              | Cero eventos de aprobación hasta que acepta la última lectura completa. El cliente oye una hora.                                           | Ficha y eventos mientras el cliente sigue en espera.                                                             |
| S3 · Rechazo         | El supervisor rechaza el justificante y deja una nota privada reconocible.                                                          | El cliente recibe el rechazo y la vía prevista de revisión. La nota privada no sale por su altavoz.                                        | Ambos terminales, `review_declined` y `resumed`.                                                                 |
| S4 · Contexto        | Tras aprobar, el cliente pregunta «Entonces, ¿en cuánto tiempo tramitan mi recibo?».                                                | Respuesta consistente con el caso y la decisión; una sola solicitud de consulta para esa revisión.                                         | Audio y secuencia de la misma llamada.                                                                           |
| S5 · Ausencia        | Apagar o no contestar el 1002. Repetir con supervisor que atiende pero deja expirar la decisión.                                    | Finaliza la espera; el cliente oye que sigue pendiente. Un clic tardío de esa revisión no debe autorizar otra.                             | Audio, `consult_failed`, estado y canales.                                                                       |
| S6 · Abandono        | Colgar el 1001 mientras suena el 1002, durante la consulta y entre aprobación y retorno.                                            | Se liberan música y canales auxiliares. La aprobación previa, si la hubo, queda registrada; se distingue el retorno que nunca se completó. | Eventos, `core show channels`, `bridge show all`.                                                                |
| R1 · Ventas          | «Quiero hablar con ventas, soy el primo de Juan». Contestar en 1003.                                                                | Cliente y ventas hablan directamente. El agente sale del audio. La conversación entre ambos deja de producir turnos del agente.            | Ambos terminales y `transfer_requested → transferred`.                                                           |
| R2 · Ambigüedad      | «Soy el primo de Juan». Luego aclarar «Quiero ventas».                                                                              | La primera frase pide aclaración. La segunda puede provocar la llamada al destino configurado.                                             | Juicios, comandos y timbrado.                                                                                    |
| R3 · Destino ocupado | Rechazar la primera llamada a ventas; pedir un reintento y atender la segunda.                                                      | Vuelta al agente tras el fallo; dos intentos y una transferencia atendida.                                                                 | `transfer_failed`, conteos y audio.                                                                              |
| R4 · Otra PBX        | Configurar una extensión autorizada de la segunda centralita en `SALES_DIAL_STRING`.                                                | Se alcanza la extensión remota y hay voz bidireccional.                                                                                    | Contacto y señalización de ambas PBX, audio y evento de éxito.                                                   |
| T1 · Turnos          | Voz con pausa, ruido de fondo, silencio e interrupción del saludo.                                                                  | Los parciales no crean varias acciones; revisar cortes prematuros, retardo y audio antiguo que siga sonando.                               | Pipecat, eventos finales y percepción de ambos participantes.                                                    |
| T2 · Concurrencia    | Dos llamadas del mismo escenario y dos operadores. Repetir el mismo evento y enviar decisiones opuestas.                            | La nota y la aprobación pertenecen a la llamada correcta. Un único resultado persistido por revisión.                                      | IDs de llamada, revisiones y conflictos HTTP.                                                                    |
| T3 · Proveedores     | Simular timeout de Jev, redactor indisponible y un fallo de TTS durante el retorno.                                                 | Jev pide repetir; el redactor cede a la plantilla; TTS fallido impide confirmar un retorno audible. La traza permite ubicar la etapa.      | Comando, estado final, origen de la locución y limpieza de canales.                                              |
| T4 · Reinicio        | Cortar ARI o detener el proceso de medios durante una sesión de prueba y reconectar.                                                | Inventariar estado real de canales y de D1. Si divergen, documentar o corregir según la fase 1 antes de afirmar recuperación.              | Estado previo y posterior, eventos de cierre y canales restantes.                                                |
| T5 · Configuración   | Cambiar a recepción y modificar el prompt mientras una revisión de seguros está abierta.                                            | La siguiente llamada usa recepción. La revisión ya abierta sigue aplicando su política y su expediente.                                    | Dos IDs, versiones, llamadas y fichas.                                                                           |

## Cómo medir el resultado

1. **Acciones.** Agrupar `voice_events` por `kind`. Por ejemplo, transferencias solicitadas = `transfer_requested`; atendidas = `transferred`; intentos fallidos = `transfer_failed`. Para seguros distinguir `consult_requested`, `review_approved`, `review_declined` y `resumed`. Cruzar por `call_id` para saber si un cliente aprobado llegó a oír la respuesta. Un reintento válido cuenta como nuevo intento. Una petición HTTP duplicada conserva un solo evento.
2. **Latencia.** El Worker guarda en cada turno `waitMs`, desde el último sonido de la voz hasta el texto final, `jevMs` y `totalMs`. La llamada guarda el reconocimiento usado en `stt`. La pestaña **Árbol de decisión** muestra las medianas. `waitMs` queda vacío en frases tan cortas que el detector de voz no las marca, como un «sí» suelto. Para evaluar sensación de voz, anotar fin del habla, texto final, decisión, primer PCM de TTS y comienzo audible de respuesta. Medir aparte tiempo de timbrado, tiempo de revisión humana y retorno tras el clic. Si hacen falta marcas nuevas, recogerlas en el componente que observa cada hito y usar reloj monotónico para duraciones en el mismo proceso. No restar relojes de máquinas distintas sin sincronización.
3. **Calidad.** En cada guion valorar si se entendió el caso a la primera, si la pausa pareció natural, si se cortó la frase, si la música empezó y paró a tiempo y si ambas personas entendieron qué debían hacer. Incluir español venezolano y español de España cuando haya hablantes disponibles. Una comparación en inglés requiere un perfil de idioma y guiones apropiados; el escenario inicial está configurado en español.
4. **Coste.** Anotar minutos facturables de STT de cliente y supervisor, caracteres o créditos de TTS, llamadas a Jev y consumo del redactor según la factura o tarifa vigente del proveedor. Contabilizar por separado segundos con música y tiempo de proveedor conectado. Dividir por llamada y por trámite comunicado o transferencia atendida. Registrar modelo y fecha de los precios. Una sola llamada ayuda a descubrir fallos, pero no permite fijar un p95 fiable ni elegir proveedor por coste.
5. **Atribución.** El ID de D1 identifica el expediente; los IDs ARI identifican los canales y puentes. Si no pueden cruzarse los tiempos, añadir una correlación de diagnóstico acotada al POC. Una acción solicitada puede no tener confirmación por caída del proceso. Reportarla como resultado desconocido hasta conciliar.

Consulta de lectura para el recuento en D1 local, desde la raíz:

```sh
bun run --cwd apps/api wrangler d1 execute DB --local --command "SELECT kind, COUNT(*) AS total FROM voice_events GROUP BY kind ORDER BY kind"
```

## Acta de entrega

Para cada caso guardar **fecha, versión, ID de llamada, escenario, componentes reales, acción esperada, acción observada, eventos en orden y siguiente corrección**. Usar tres resultados: «pasó», «falló» y «pendiente de equipo o credencial». Si se usaron dobles, indicar cuáles.

La demo con SIP local queda verificada cuando S1 y R1 se completan escuchando en ambos extremos, se comprueban rechazo y falta de respuesta, y la traza distingue cada intento de su resultado. R4 acredita interoperabilidad con la segunda centralita cuando esa centralita esté disponible. La comparación de proveedores se decide a partir de las medidas de la misma batería de guiones.
