# Hipótesis comercial y medición

Estas ideas vienen de notas compartidas desde otros chats. No son resultados de un piloto ni decisiones de precio.

## Servicio e hipótesis de valor

La propuesta explorada es implantar y operar recepción telefónica con IA sobre la telefonía y los sistemas que el cliente ya utiliza. El proveedor configura el flujo, integra sistemas, define políticas, mantiene pruebas y revisa resultados. El cliente compra una operación que resuelve trabajo telefónico y deja trazabilidad, no solamente acceso a una API de voz.

La repetibilidad sería un activo: escenarios sectoriales con vocabulario, horarios, intenciones, condiciones, acciones permitidas, frases de recuperación y pruebas. Hipótesis a validar: la décima implantación del mismo vertical debería requerir mucho menos trabajo que la primera.

## Segmento y primer flujo propuestos

- **Segmento posible**: clínicas estéticas atendidas por un call center subcontratado.
- **Acceso inicial**: una amiga trabaja con una empresa que externaliza servicios de call center; puede ser un canal para descubrir el proceso, no se ha confirmado un piloto formal.
- **Primer trabajo**: gestionar solicitudes de citas, comprobar disponibilidad y derivar o escalar cuando no sea seguro automatizar.
- **Dependencia crítica**: averiguar qué agenda usa una clínica real. Flowww aparece en las notas, pero no se ha confirmado que sea el sistema del piloto ni que su API permita escritura.

## Contrato de conectores propuesto

Las notas proponen un catálogo independiente del proveedor de voz con operaciones como:

- `search_customer` (buscar a una persona por datos permitidos)
- `check_availability` (consultar disponibilidad)
- `list_appointments` (consultar citas)
- `create_appointment`, `reschedule_appointment`, `cancel_appointment`
- `transfer_call` (solicitar una transferencia)

Cada herramienta apuntaría a la plataforma/Worker, que valida identidad, permisos, datos obligatorios, confirmación y política antes de llamar al sistema externo. El sistema externo devuelve un identificador o estado verificable. Una herramienta ofrecida o invocada no es prueba de que haya completado la operación.

Orden de exploración anotado: agenda en lectura → identificación por teléfono → transferencia humana → escritura en agenda con confirmación → notificaciones. Para la demo, se propuso empezar con una agenda simulada en D1/SQLite; el código actual aún no implementa ese contrato ni la operación de reservar.

## Medición: seguir el trabajo hasta el resultado

La cadena a registrar por separado es:

1. Conversación (en voz, la llamada) y su canal.
2. Turno/intervención final, con la versión de plantilla aplicada.
3. Juicio del modelo.
4. Decisión de la política.
5. Acción solicitada.
6. Acción completada, confirmada por el sistema externo.
7. Resultado de negocio.

Las notas condensaron juicio y decisión en una secuencia de seis eslabones; aquí se separan porque en el código son conceptos distintos. No contar fragmentos parciales o reintentos como nuevas intervenciones; deduplicar por conversación y turno. Registrar selección del modelo, petición al sistema y confirmación de ejecución en campos separados.

### Métricas candidatas

| Área         | Métrica posible                                                                                                           | Pregunta que responde                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Comprensión  | Exactitud por escenario: solicitud clara, ambigua, corrección, cambio de tema, fuera de catálogo                          | ¿Dónde entiende mal?                                                |
| Conversación | Aclaraciones necesarias e innecesarias; repreguntas consecutivas                                                          | ¿Pregunta cuando hace falta sin atascar la llamada?                 |
| Modelo       | Calibración por bandas de confianza; p50/p95 de Jev                                                                       | ¿Las decisiones inciertas se comportan como tal y cuánto tardan?    |
| Ejecución    | Operaciones correctas, fallidas, duplicadas y no autorizadas                                                              | ¿La política y el conector completan el trabajo sin causar errores? |
| Resultado    | Resolución sin humano; citas completadas por cada 100 llamadas con intención de agendar; derivaciones correctas; abandono | ¿Resuelve el problema para la organización y quien llama?           |
| Economía     | Coste por cita completada; coste por operación/llamada resuelta                                                           | ¿Qué cuesta entregar un resultado útil?                             |
| Operación    | Tiempo de implantación y mantenimiento por organización                                                                   | ¿Se vuelve repetible el servicio?                                   |

Las acciones incorrectas completadas deben analizarse aparte de los errores de clasificación; las acciones destructivas sin confirmación deberían ser cero. Definir criterios de éxito antes de probar y comparar con una línea base existente.

### Por qué no basta medir como un IVR

En un IVR los errores son de diseño: si un menú enruta mal, lo hace siempre, se encuentra una vez y se corrige. En Her los errores son estadísticos: el mismo flujo acierta con unas personas y falla con otras según cómo hablen. Hay que medir por muestreo y de forma continua, por versión de plantilla, y repetir los escenarios antes de publicar cada cambio de pregunta o umbral.

**Contención no es resolución.** La contención (conversaciones que no pasan a un humano) también sube cuando la persona se rinde y cuelga. Un ejemplo publicado por Nextiva muestra un mismo mes con 75% de contención y 57% de contención con resolución real. Contar como resuelta solo una conversación contenida, cuya acción confirmó el sistema externo y sin nuevo contacto de la misma persona dentro de un plazo (criterio propuesto por NICE). Una brecha creciente entre contención y resolución indica personas atrapadas.

Añadir a las métricas candidatas la **fricción**: cuántas confirmaciones y aclaraciones pide por conversación. Un sistema que confirma todo es seguro e insoportable.

Los escenarios JSON del laboratorio pueden especificar categoría y resultado esperado. Las 34 situaciones citadas en las notas son un conjunto de regresión pequeño; no prueban desempeño poblacional. La nota “100 llamadas ≈ ±6 puntos” es una aproximación no verificada y depende del nivel de confianza, proporción observada y diseño del muestreo; no usarla como afirmación universal.

## Hipótesis de costes y monetización

Una nota antigua propone cobro por uso y que el cliente elija perfiles de voz.

### Estimación por minuto (diciembre de 2026)

Precios publicados por los proveedores o recogidos por terceros; varían según la fuente y la fecha. Verificar antes de ofertar.

| Pieza                                                                    | Coste aprox. por minuto |
| ------------------------------------------------------------------------ | ----------------------- |
| Telefonía entrante Twilio, número local en España                        | $0,006–0,008            |
| STT Deepgram en streaming                                                | ~$0,0077                |
| TTS ElevenLabs Flash ($0,04–0,05 / 1.000 caracteres; agente habla ~40%)  | ~$0,016–0,020           |
| Jev ($0,042 / millón de tokens de entrada; ~4 turnos/min de ~3.000 tok.) | ~$0,0005                |
| Redactor LLM opcional y servidores (estimación propia)                   | ~$0,005                 |
| **Total**                                                                | **≈ $0,04**             |

El TTS domina; Jev es irrelevante en coste. Un IVR por teclado cuesta casi solo la telefonía (~$0,008/min): Her es unas cinco veces más caro por minuto. Un teleoperador en España cuesta, con todo incluido, entre 0,30 y 0,90 € por minuto en llamada (estimación propia a partir de los 16.576 € brutos anuales del nivel 10 del convenio de contact center en 2025, más Seguridad Social, ocupación, supervisión y margen del outsourcing).

**Ejemplo con una aseguradora mediana**: 1 millón de llamadas al año de 4 minutos (como escala, Pelayo publicó 3,5 millones de contactos al año en 2013).

- Todo humano a ~0,5 €/min: unos 2 M€ al año.
- Her resuelve el 40%; el 60% restante pasa a un humano tras 1,5 min. IA: ~2,5 M min, unos 100.000 €. Humano: ~2,1 M min si el contexto acorta la llamada, unos 1,05 M€. Total ~1,15 M€.

El coste de la IA casi no pesa: lo que decide la economía es la tasa de resolución real. Con un 10% de resolución, Her cuesta más que el IVR y apenas ahorra. Todas las cifras del ejemplo son supuestos, no datos de un cliente.

## Riesgos y requisitos por descubrir

- Si se tratan datos de salud o identificación personal, concretar finalidad, minimización, retención, residencia, acceso y contrato de encargado antes de usar datos reales.
- Un DNI o número de teléfono identifica registros, pero no autentica por sí solo a una persona.
- Voz española/venezolana requiere prueba auditiva en llamada telefónica real; disponibilidad de una voz en un catálogo no garantiza naturalidad por el canal telefónico.
- Una transferencia atendida, el resumen para la persona humana y el retorno si no contestan necesitan pruebas de flujo real y límites ante bucles o llamadas perdidas.

## Fuentes de precios y medición

- [Deepgram pricing](https://deepgram.com/pricing), [ElevenLabs API pricing](https://elevenlabs.io/pricing/api), [Twilio SIP España](https://www.twilio.com/en-us/sip-trunking/pricing/es), [precio de Jev (eesel)](https://www.eesel.ai/blog/typesafe-jev-pricing).
- [Convenio de contact center (Adecco)](https://adecco.es/sectores/sector-contact-center), [contactos de Pelayo (2013)](https://tribunacontactcenter.com/2013/03/14/verbio-integra-sus-soluciones-en-el-contact-center-de-pelayo/).
- [Nextiva: containment rate](https://www.nextiva.com/blog/containment-rate.html), [NICE: virtual agent containment](https://www.nice.com/ai-virtual-agent-platform/virtual-agent-containment-rate).
