# Minger: visión y alcance conocido

> Estado: síntesis inicial. “Minger”, “HER” y `ming-her` aparecen en el material; el nombre canónico está pendiente de confirmar.

## Hipótesis de producto

El proyecto explora un servicio gestionado de atención con IA para organizaciones, gobernado por un **modelo de decisión** que controla el negocio y no el LLM. La hipótesis de valor no es revender una combinación de modelos de voz, sino configurar, conectar y operar un flujo que entienda la solicitud, actúe en los sistemas de la organización o transfiera a una persona, y permita saber qué se decidió en cada turno y por qué.

La visión (confirmada por Juan el 9 de diciembre de 2026) propone:

- **Omnicanal por diseño, voz primero.** Voz, WhatsApp, Instagram u otros canales comparten el mismo modelo de decisión; cada canal solo adapta la entrada y la salida. La voz se elige como primer canal para aprender la tecnología, no porque el producto sea solo telefónico.
- Integrarse con la telefonía y las herramientas que ya usa cada organización, y permitir dar de alta o comprar un número desde la propia plataforma (lo hace Aircall; ver [conclusiones de Aircall](./aircall-comparison.md)).
- Probar español (acento venezolano) e inglés en las primeras pruebas de concepto. Sigue abierto qué mercado define el piloto (ver [preguntas abiertas](./open-questions.md)).
- Aislar configuración, credenciales y datos por organización si se convierte en un servicio multicliente.
- Reutilizar plantillas en capas: generales → sectoriales → por organización (ver abajo). La hipótesis comercial es que una nueva clínica cueste menos de implantar que la primera.
- Medir una cadena completa: conversación → turno → juicio → decisión → acción solicitada → acción completada → resultado de negocio.

Esto sigue siendo una **hipótesis de producto**, no una plataforma multitenant ni omnicanal ya construida.

## Modelo de decisión

El modelo de decisión es el núcleo del producto. Separa tres responsabilidades:

1. **Juicios** (Jev): preguntas tipadas —elección, sí/no, puntuación— que devuelven probabilidades sobre el turno. Son opacos individualmente, pero acotados: solo pueden responder dentro de las opciones definidas.
2. **Política** (código del negocio): reglas deterministas que, a partir de juicios y estado de la conversación, eligen la decisión. Es la parte auditable: dada la misma entrada, la misma decisión.
3. **Lenguaje** (frases fijas o un LLM redactor, opcional): convierte la decisión en palabras. Es la única “caja negra” y no puede elegir acciones.

Una **plantilla** empaqueta preguntas, umbrales, reglas, frases, acciones permitidas y escenarios de prueba. Se proponen tres capas:

| Capa         | Ejemplos                                                        | Quién la mantiene |
| ------------ | --------------------------------------------------------------- | ----------------- |
| General      | Frustración, inyección, despedida, silencio, petición de humano | Plataforma        |
| Sectorial    | Intenciones y datos de una clínica estética: tratamiento, cita  | Plataforma        |
| Organización | Departamentos, horarios, nombres, umbrales ajustados, frases    | Implantación      |

Pendiente de diseñar: cómo se combinan las capas (qué puede sobrescribir una organización), cómo se versionan y cómo se registra en cada turno la versión de plantilla que decidió. Hoy no existe: las preguntas y la política están escritas en código para una recepcionista genérica en inglés (“Acme”).

### Un IVR conversacional

Her es, en arquitectura, un IVR: flujos deterministas definidos por el negocio. Cambian cuatro cosas: la entrada es lenguaje libre en lugar de un menú; la persona puede saltar de paso, corregir o pedir dos cosas a la vez; el sistema sabe cuándo duda y confirma en proporción al riesgo; y el mismo modelo sirve en todos los canales. [Rasa CALM](https://rasa.com/docs/learn/concepts/calm/) y Dialogflow CX están en la misma familia (el LLM emite órdenes acotadas y los flujos se ejecutan de forma determinista). Lo propio de Her son los juicios tipados con probabilidades y sin texto generado, la auditoría por turno y el servicio gestionado.

### Lección de Dialogflow: no crecer una taxonomía de intenciones

Google no cerró Dialogflow: el 31 de octubre de 2025 retiró la consola de Dialogflow CX y la integró en Conversational Agents, junto a Vertex AI Agent Builder; la API sigue. Lo que quedó atrás fue el paradigma de intenciones: clasificar cada frase en una de cientos de intenciones entrenadas con ejemplos. Con cientos de intenciones la lista se vuelve inmanejable, añadir una rompe otras y las conversaciones se rompen cuando lo dicho no encaja ([arXiv 2402.04955](https://www.arxiv.org/abs/2402.04955v1)).

Her se diferencia en que Jev no se entrena con ejemplos, responde varias preguntas pequeñas por turno con probabilidades, y la política combina juicios, estado y riesgo. Pero si la pregunta de intención crece a cientos de opciones, Her hereda el mismo problema. Regla de diseño: **cada paso del flujo pregunta solo por las opciones válidas en ese paso**, con preguntas pequeñas, en lugar de una taxonomía global. Una pregunta de elección de Jev solo devuelve opciones existentes, como un NLU, y entiende como un LLM.

### Por qué acota el riesgo

Las palabras de quien llama son una entrada no fiable y solo se convierten en elecciones entre opciones cerradas. Una inyección de instrucciones puede, en el peor caso, empujar hacia una opción permitida equivocada, pero no inventar una acción. El riesgo máximo de un paso queda acotado por las acciones que ese paso permite. Es el mismo principio que el trabajo [CaMeL](https://arxiv.org/abs/2503.18813) de Google DeepMind (2025): el flujo de control sale de una fuente fiable y los datos no fiables no pueden alterarlo. No hay estudios independientes que midan cuánto riesgo quita esta arquitectura; es un argumento de diseño, no un resultado.

La confianza de Jev decide si **actuar, confirmar o aclarar**; no autoriza la acción. Lo que autoriza es el nivel de riesgo que el negocio asigna a cada acción:

| Nivel | Ejemplo en una aseguradora                            | Qué exige además del juicio                       |
| ----- | ----------------------------------------------------- | ------------------------------------------------- |
| Bajo  | Horarios, estado general de un trámite                | Nada                                              |
| Medio | Datos de la póliza, abrir un parte de siniestro       | Identidad verificada (PIN u OTP) y confirmación   |
| Alto  | Cambiar la cuenta bancaria, cancelar la póliza, pagar | Identidad fuerte, regla de negocio y quizá humano |

Las decisiones de negocio —aprobar un siniestro o una prima— las toma el sistema de reglas de la organización, no el agente de voz. Her recoge los datos, llama a ese sistema y comunica fielmente su respuesta.

Los umbrales solo significan algo si están calibrados: cuando Jev da 0,8, debe acertar cerca del 80% de las veces con llamadas reales. Los umbrales actuales de `policy.ts` no lo están.

### Entrada por teclado (DTMF)

La voz no es la única entrada: PIN, número de póliza o “pulse 1 para confirmar” llegan por teclado. Asterisk recibe los tonos y Pipecat los expone como `InputDTMFFrame`. Pipecat ofrece un `DTMFAggregator` que convierte las teclas en texto (“DTMF: 1234”) para el contexto del LLM; para un PIN eso no sirve, porque acabaría en el contexto, en las trazas y en la base de datos. Un PIN se intercepta antes y se valida en código; la traza solo registra “identidad verificada: sí/no”. El teclado también sirve de respaldo cuando el STT falla por ruido.

## Cliente y primer caso de uso considerados

Las notas identifican como posible piloto a una empresa amiga que subcontrata call centers para clínicas estéticas, con agenda de citas como primer flujo. Aún no se ha confirmado el software de agenda que usa; Flowww aparece como posibilidad, pero no está verificada la escritura mediante su API.

También hay propuestas más acotadas o diferentes: una recepcionista genérica, una demo de navegador antes de llamar por teléfono, y una demo en inglés para reservar una cita. No está resuelto cuál de ellas define el siguiente entregable.

## Principio de autoridad propuesto

Jev interpreta lenguaje y propone juicios. El código aplica reglas, valida datos y limita las operaciones. El sistema externo —por ejemplo, la agenda o la centralita— debe confirmar si la operación se completó. Una confianza del modelo no equivale a una garantía de acierto ni autoriza por sí sola una operación de riesgo.

El código actual aún no ejecuta reservas reales: la política puede clasificar una solicitud como reserva, pero no consulta una agenda ni recibe confirmación de una cita creada.

## Cómo diferenciar el valor del producto

El posicionamiento que aparece en las notas es operación gestionada y gobernada: conectar canales y sistemas, que el negocio controle cada decisión, definir políticas, mantener escenarios y conectores, medir la resolución y gestionar los casos fallidos. ElevenLabs y Jev son proveedores o componentes sustituibles dentro de esa propuesta, no el producto por sí mismos.

Her se posiciona como **capa de decisión independiente del proveedor de voz**: puede ir encima de ElevenLabs Agents (como ya hace el laboratorio mediante Custom LLM), de Pipecat o, más adelante, de la plataforma de centro de contacto de un cliente. La prueba con Pipecat se justifica por coste, control de la telefonía (transferencias, teclado) e independencia de proveedor, no porque ElevenLabs no sirva. Para muchas pymes, ElevenLabs Agents o Aircall bastan; Her no compite en calidad de voz.

Queda por demostrar el diferenciador frente a las herramientas nativas de voz y workflow. Una comparación útil mediría, sobre los mismos casos, acciones correctas completadas, errores o duplicados, recuperación ante fallos, latencia de voz completa, coste por resultado y esfuerzo de implantación/mantenimiento.

## Alcance del repositorio hoy

El repositorio es un laboratorio local: recibe turnos del agente de ElevenLabs, evalúa cuatro juicios con Jev, aplica una política fija, devuelve respuesta/tool call y guarda trazas en D1 local. Incluye una interfaz de inspección y escenarios de regresión. Las preguntas, frases y departamentos (ventas, soporte, facturación) son de una recepcionista genérica en inglés, no de una clínica. No contiene aún plantillas configurables, agenda real, transferencia ejecutable, aislamiento multitenant, otros canales, despliegue de Cloudflare ni tratamiento de audio propio.

Para el detalle de implementación y la separación por fases, ver [estado implementado y fases](./implementation-status.md) y [decisiones y alternativas de Cloud](./decisions-cloud.md).

La hipótesis comercial y el diseño de medición están en [hipótesis comercial y medición](./business-and-measurement.md). Las conclusiones del estudio de Aircall se recogen en [Aircall y Minger](./aircall-comparison.md).
