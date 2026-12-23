# Minger

Glosario del dominio de atención automatizada multicanal. El nombre comercial sigue pendiente de confirmar.

## Interacción y resultado

**Canal**:
El medio por el que la persona contacta: voz, WhatsApp, Instagram u otro. Cada canal adapta entrada y salida; el modelo de decisión es el mismo.
_Evitar_: Integración, cuando se hable del medio de contacto.

**Conversación**:
El intercambio completo entre una persona y una organización por un canal, con o sin intervención humana. En voz, una conversación es una llamada.
_Evitar_: Sesión.

**Llamada**:
Una conversación por el canal de voz.
_Evitar_: Conversación, cuando se hable de otro canal.

**Turno**:
Una intervención final de la persona que el sistema evalúa y a la que responde. Los fragmentos parciales de voz, o varios mensajes seguidos de chat que forman una sola petición, no son turnos distintos.
_Evitar_: Mensaje, cuando se refiera a la unidad de evaluación.

**Juicio**:
La respuesta tipada de Jev a una pregunta sobre un turno, como intención, departamento, riesgo de inyección o frustración.
_Evitar_: Acción, decisión, resultado.

**Decisión**:
La elección que hace la política a partir de los juicios y del estado de la conversación.
_Evitar_: Predicción, cuando la política ya ha elegido una ruta.

**Modelo de decisión**:
El conjunto de juicios, política y frases que gobierna una conversación. El LLM, si lo hay, solo redacta lo que la política ya decidió.
_Evitar_: Agente, cuando se quiera decir quién decide.

**Plantilla**:
Un paquete versionado de preguntas, umbrales, reglas, frases, acciones permitidas y escenarios. Se apila en capas: general, sectorial y de organización.
_Evitar_: Prompt.

**Acción solicitada**:
La operación que el sistema intenta ejecutar, como consultar disponibilidad, crear una cita o transferir la llamada.
_Evitar_: Acción completada, éxito.

**Acción completada**:
Una operación cuyo sistema de destino confirmó el resultado. Una intención, una herramienta invocada o un registro de auditoría por sí solos no prueban que se completara.
_Evitar_: Acción solicitada, intento.

**Nivel de riesgo**:
La clasificación que el negocio asigna a cada acción (bajo, medio, alto) y que fija qué exige antes de ejecutarla: identidad verificada, confirmación, regla de negocio o un humano. La confianza de un juicio no lo sustituye.
_Evitar_: Confianza, cuando se hable de autorización.

**Contención**:
Una conversación que termina sin pasar a un humano, se haya resuelto o no.
_Evitar_: Resolución.

**Resolución**:
Una conversación contenida cuya acción confirmó el sistema externo y sin nuevo contacto de la misma persona dentro de un plazo.
_Evitar_: Contención.

**Resultado de negocio**:
El efecto que importa a la organización, como una cita confirmada, una consulta resuelta o una transferencia atendida.
_Evitar_: Clasificación, respuesta.

## Operación

**Organización**:
La empresa atendida y el límite previsto para su configuración, políticas, credenciales y datos.
_Evitar_: Tenant, salvo en discusiones técnicas.

**Conector**:
Una interfaz controlada hacia un sistema de la organización, que permite consultar datos o solicitar una operación.
_Evitar_: Integración, cuando se necesite distinguir el contrato operativo de una instalación comercial.
