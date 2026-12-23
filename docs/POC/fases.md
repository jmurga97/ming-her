# Implementación por fases

Cada fase tiene una prueba de salida. Si pasa en el checkout actual, conservar la implementación y pasar a la dependencia siguiente. Las fases 1 y 2 se pueden ejecutar en paralelo. La fase 3 prueba voz sobre la centralita. Seguros y recepción comparten ese transporte y sus políticas se pueden ensayar por separado.

## 0. Recuperar el punto de partida

**Entrada.** Repositorio y acceso a una terminal. Leer `AGENTS.md`, revisar `git status --short` y contrastar el inventario del [índice](README.md) con los archivos locales. Conservar los cambios de otros agentes y las notas locales.

1. Usar Bun 1.4 y Node 24. Ejecutar `bun install`. Para el Worker, revisar los nombres de las variables de `apps/api/.dev.vars`; la integración existente usa `JEV_API_KEY` y `LLM_SECRET`. Mantener los valores fuera de Git y de los ejemplos.
2. Revisar la migración existente. Ejecutar `bun run db:migrate:local`. Ante un cambio real de esquema, editar su definición exportada desde `packages/db/src/schema/index.ts`, ejecutar `bun run db:generate --name <nombre>` e incluir juntos SQL y metadatos. Conservar la tabla y los datos del primer POC.
3. Ejecutar `bun run build`, `bun run check`, `bun run lint` y `bun run --cwd apps/api check:policy`. Levantar `bun run dev` y ejecutar `bun run smoke` desde otra terminal. Abrir el inspector original y el [panel de voz](http://127.0.0.1:5180/voz).
4. Si el directorio Python existe, anotar la versión de su `requirements.txt`. Ejecutar su suite como indica la [matriz](pruebas-y-medicion.md#pruebas-sin-un-teléfono). Anotar los fallos por capa.

**Salida.** Un listado corto de archivos presentes, verificaciones que pasaron, fallos reproducibles y requisitos físicos disponibles. Si únicamente falla el registro SIP, se puede avanzar con la fase 1.

## 1. Cerrar el dominio y probarlo sin audio

**Entrada.** Worker y D1 local. **Entregables.** Una solicitud de revisión de prima, una transferencia a ventas y una traza reproducible por operación.

1. En `scenarios.ts`, verificar IDs, saludo, intenciones válidas, locuciones, versión y ficha ficticia. Al abrir la llamada, persistir escenario, versión, prompt y expediente. Cambiar la configuración global mientras sigue abierta para demostrar que estos datos se mantienen.
2. En `models.ts`, reutilizar el cliente de Jev del primer POC. Enviar el turno final, la frase anterior y contexto relevante. Exigir respuestas tipadas y probabilidades válidas. Con confianza insuficiente, pedir aclaración. Si falla el proveedor, emitir la frase de recuperación. Mantener la decisión en código.
3. En `policy.ts`, aplicar la tabla de [transiciones](contratos-y-politica.md#estados-y-autoridad). Probar por separado la frase del cliente, la del supervisor y el clic del operador. La petición del cliente solo aporta contexto. Un «sí» del supervisor solo decide justo después de oír entera la frase que recibirá el cliente.
4. En `http.ts` y `store.ts`, verificar validación de cuerpos, identificación de llamada, revisión de estado e idempotencia. Confirmar que el evento y el estado cambian en el mismo lote D1. Revisar específicamente dos clics contradictorios y una respuesta HTTP perdida después de guardar.
5. Tratar la tramitación de seguros como acción de base de datos. Para la demo actual, el efecto confirmado es la autorización registrada por el operador. Si la demo se amplía para afirmar que se creó una orden de conciliación, insertar esa orden local, con ID único por operación, antes de anunciarla como creada. Un evento de aprobación por sí solo acredita únicamente la autorización.
6. Ejecutar `bun run --cwd apps/api check:voice`. Repetir dos frases representativas contra el Jev real en una D1 de ensayo si cambia una pregunta, el modelo o un umbral.

**Salida.** La misma entrada tipada en el mismo estado produce la misma decisión. Una petición repetida conserva un solo efecto. Un conflicto de decisión es visible. La consulta de actividad diferencia intentos, éxitos y fallos.

## 2. Levantar Asterisk y aislar los problemas de red

**Entrada.** Docker, los archivos de `infra/asterisk` y dos clientes SIP. **Entregable.** Conversación persona a persona por la LAN.

1. Seguir la [guía de telefonía](../../infra/asterisk/README.md). Crear `.env.voice` a partir de `.env.example` sin sobrescribir la configuración existente. Rellenar IP **LAN** del host y credenciales separadas para 1001, 1002, 1003 y ARI. Usar los puertos y modos de red definidos en Compose.
2. Validar `docker compose --env-file .env.voice config --quiet`; construir y arrancar primero el servicio `asterisk`. Comprobar `pjsip show contacts` y `moh show files` dentro del contenedor. Un manifiesto válido aún necesita que se ejecute la imagen.
3. Registrar el iPhone como 1001 y un segundo cliente como 1002. Llamar desde 1001 a 1002, contestar y hablar en ambos sentidos durante varios segundos. Colgar desde cada lado en dos ensayos. Resolver primero señalización y audio unidireccional mediante IP anunciada, cortafuegos, RTP y permisos de red local.
4. Con Worker activo, arrancar `voice` y comprobar el registro de la aplicación Stasis `ming-voice`, las credenciales ARI y la conexión al Worker desde el contenedor. En macOS, seguir el ajuste de red del host indicado en la guía. Mantener el panel y ARI accesibles por loopback.

**Salida.** Dos contactos SIP registrados, conversación directa audible, archivos de espera presentes y aplicación Stasis registrada. Guardar versiones de Asterisk, Compose y sistema. Si el 7000 salta al supervisor de respaldo, registrar que el agente aún no ha atendido.

## 3. Probar un turno hablado completo

**Entrada.** Fases 1 y 2. **Entregable.** Un saludo audible y una respuesta derivada de una única intervención final.

1. Verificar en `asterisk.py` que los eventos ARI y el medio viajan por WebSockets separados. Asociar el canal externo al interlocutor correcto mediante su identificador. Comprobar `MEDIA_START`, formato `slin16`, PCM mono a 16 kHz y entrada en el puente.
2. Seguir el recorrido en `speech.py`. Cada trama binaria alimenta Pipecat. Silero detecta actividad. Deepgram entrega transcripción en streaming. La estrategia de cierre agrega transcripción y pausa de voz configurada en 600 ms. Medir el tiempo observado con audio real; esos 600 ms son un parámetro de la estrategia.
3. Pronunciar una frase con una pausa breve. Comprobar que los parciales no crean decisiones en D1. Pronunciar dos peticiones separadas y comprobar que quedan dos turnos. Ensayar una interrupción durante el saludo y durante el anuncio de una acción. Verificar la política de interrupción de cada locución y el descarte de audio encolado cuando proceda.
4. Verificar que ElevenLabs entrega PCM a medida que sintetiza y que se respeta el control de flujo de Asterisk. Esperar confirmación del último fragmento antes de desmontar el puente de una locución obligatoria. Distinguir audio enviado al núcleo de Asterisk de audio escuchado en el teléfono.
5. Si se cambia de STT o TTS, ejecutar primero el contrato de [sustitución de proveedor](contratos-y-politica.md#sustituir-una-pieza) y después los mismos ensayos con el mismo guion.

**Salida.** Una llamada desde 1001 al 7000 produce saludo, turno, juicio, decisión y respuesta audible. Se conoce el punto de fallo si falta alguna de las seis señales.

## 4. Completar la consulta privada del seguro

**Entrada.** Fase 3, 1001 y 1002 registrados, panel abierto. **Entregable.** Un cliente espera y recupera su propia llamada con el resultado correcto.

1. Elegir **Cobros de seguros** en el panel. Llamar desde 1001 y pedir revisar el justificante. Esperar `consult_requested`. Confirmar que termina la locución de espera y después empieza la música.
2. Comprobar que el cliente sale del puente de voz del agente. Originar la llamada a 1002. Leer el resumen al supervisor por un canal de medios privado. La ficha de la llamada concreta debe estar visible en el panel y el botón se habilita tras `supervisor_contacted`.
3. Hacer que el supervisor diga una frase reconocible. Verificar su transcripción y comprobar desde 1001 que solo se oye música. Pulsar **Autorizar tramitación**, con nota opcional. Conservar decisión y contexto en D1 aunque la consulta privada termine.
4. Liberar el canal del supervisor, detener la música, reconectar el audio del cliente y reproducir la respuesta fijada por el resultado. Verificar `resumed` tras confirmar la reproducción. Preguntar de nuevo por el justificante y comprobar que conserva la decisión sin volver a llamar a 1002.
5. Repetir con rechazo, supervisor ausente, supervisor que cuelga antes de decidir, cliente que cuelga estando en espera y clic que coincide con el vencimiento del plazo. Para el piloto actual hay 90 segundos para decidir desde el resumen o el último turno del supervisor, y 30 si cuelga. Registrar qué ocurre en cada caso y verificar que no quedan canales ni decisiones huérfanas.

**Salida.** Aprobación y rechazo se oyen correctamente en llamadas diferentes. El cliente nunca oye la consulta privada. Un intento fallido vuelve con un resultado pendiente. La ficha conserva la diferencia entre autorización y retorno efectivo al cliente.

## 5. Completar recepción y transferencia

**Entrada.** Fase 3 y un destino de ventas que pueda contestar. **Entregable.** Conversación cliente–ventas con el agente de voz retirado.

1. Elegir **Recepción de ventas** y hacer una llamada nueva. Decir «Quiero hablar con ventas, soy el primo de Juan». La política permite el destino lógico `sales`. Ensayar también «Soy el primo de Juan» sin nombrar un destino y pedir aclaración.
2. Traducir `sales` al destino de confianza del dialplan. La configuración inicial utiliza 1003. El texto dicho por la persona nunca se usa para formar una cadena de marcado.
3. Comprobar timbrado, respuesta del destino y unión de canales. Registrar `transferred` cuando el destino haya respondido y el puente esté formado. Confirmar voz bidireccional cliente–ventas y ausencia de nuevas intervenciones STT/TTS del agente. La aplicación ARI puede seguir manteniendo el puente hasta el cuelgue.
4. Repetir ocupado o sin respuesta. Comprobar `transfer_failed`, vuelta al agente, contexto y posibilidad de reintentar mediante una nueva petición. Con una segunda centralita disponible, cambiar **solo** el destino de confianza, repetir el ejercicio y registrar dónde contestó ventas.

**Salida.** Un fallo seguido de un éxito produce dos solicitudes y una transferencia atendida. El marcado hacia otra PBX queda como ensayo independiente si solo se dispone de las extensiones locales.

## 6. Validar el panel, el prompt y la reutilización

**Entrada.** Las fases 4 y 5 pueden suministrar llamadas reales. Para revisar la interfaz se permiten llamadas ficticias en una base de ensayo.

1. Revisar en `/voz` la lista, la ficha, los estados de carga y error y los conteos de actividad. Abrir dos llamadas simultáneas. Mientras se escribe una nota en una ficha, hacer entrar otra llamada. Verificar que el clic usa el ID de la ficha mostrada. Probar un segundo navegador con una decisión obsoleta y comprobar el refresco posterior al conflicto.
2. Guardar un escenario y un prompt, recargar el panel y abrir una llamada nueva. Contrastar la nueva llamada con otra ya abierta. El formulario del POC usa Ming Components y el cliente de tipos del Worker; ampliar los controles existentes solo si la prueba requiere más información.
3. Ejecutar con prompt vacío, después con prompt y credenciales válidas de Workers AI, y finalmente con el servicio indisponible. Revisar en el evento el origen de la locución. La aprobación, el estado y el destino siguen fijados por la política bajo los tres modos.
4. Para probar modularidad, intercambiar una fábrica de proveedor por un doble en una prueba, dejando intactos la política y ARI. Para añadir un escenario real seguir el inventario de cambios de [contratos y política](contratos-y-politica.md#añadir-un-escenario).

**Salida.** El operador cambia escenario entre llamadas sin editar Python ni reiniciar Asterisk. Las decisiones de la ficha activa sobreviven a un refresco. Un fallo del redactor conserva una locución válida y el mismo comando.

## 7. Ensayo de evaluación y cierre

Ejecutar la [matriz de aceptación y medición](pruebas-y-medicion.md). Usar D1 aislada para los ensayos sintéticos y una cohorte identificable para llamadas reales. Entregar el resultado por caso, las trazas de las dos llamadas principales, incidencias con sus pasos de reproducción y una conclusión sobre qué probar después. Una ausencia de credenciales, de motor Docker o de segundo dispositivo se anota junto al caso afectado. Una prueba por HTTP o con audio simulado conserva su propio resultado.
