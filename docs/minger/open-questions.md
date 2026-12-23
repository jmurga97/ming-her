# Preguntas abiertas para consolidar Minger

Respóndeme por número; “no decidido” también sirve. Las respuestas permitirán reconciliar este resumen con tus otros chats sin inventar decisiones.

## Resueltas el 9 de diciembre de 2026

- **Telefonía futura**: Asterisk + Pipecat es la dirección de las pruebas de concepto, con Jev como núcleo. ElevenLabs deja de ser responsable de STT y turnos en esa línea; su TTS sigue siendo candidato.
- **Alcance**: la visión es omnicanal bajo un mismo modelo de decisión; la voz va primero.

## Abiertas

1. **Nombre**: ¿el nombre del producto es Minger, HER, otro, o por ahora solo `ming-her` es el nombre del repositorio?
2. **Qué significa Cloud**: ¿querías documentar específicamente Cloudflare (Workers/D1), o también las propuestas de infraestructura en la nube como Postgres en la UE y servicios de voz externos?
3. **Primer usuario y mercado**: Juan contempla ofrecer el servicio en Venezuela (9 dic. 2026), lo que explica el acento venezolano; las notas mantienen un posible piloto con clínicas en España. ¿Cuál va primero? Ver [Venezuela](../venezuela/README.md).
4. **Qué demo quieres cerrar primero**: ¿reservar una cita con agenda simulada, completar una llamada telefónica real, o demostrar transferencia a humano? ¿Cuál es la prioridad entre esos tres?
5. **Dónde vive el modelo de decisión**: ¿se queda en el Worker TypeScript y Pipecat lo llama por HTTP, o se mueve a Python junto a Pipecat? Hoy el endpoint `/chat/completions` del Worker permite probar sin moverlo.
6. **Arquitectura de producción**: ¿hay ya una decisión de mantener Cloudflare Workers/D1, o solo fue la forma más rápida de probar localmente? ¿Existe un requisito decidido de residencia de datos en la UE?
7. **Plantillas en capas**: ¿qué puede cambiar una organización sobre la capa general o sectorial? ¿Solo frases y umbrales, o también preguntas y reglas? Cambiar una pregunta cambia la calibración de sus umbrales.
8. **Datos de la persona**: reservar exige extraer nombre, fecha o tratamiento, no solo clasificar. ¿Lo extrae Jev, otro modelo o el STT con reglas? Confirmarlo con la documentación de TypeSafe antes de diseñar el flujo de cita.
9. **Producto gestionado**: ¿la oferta multitenant con configuración y credenciales aisladas es tu dirección actual, o una hipótesis para validar después del piloto?
10. **Agenda/conectores**: ¿qué software usa realmente la clínica piloto? ¿Tenemos permiso o documentación para leer y crear citas en un entorno de prueba?
11. **Datos de llamadas**: ¿qué quieres conservar en el primer piloto: transcripción, audio, identificador/teléfono, datos de cita? ¿Por cuánto tiempo? Las notas señalan RGPD y posible dato de salud, pero no registran una política acordada.
12. **Números**: ¿la organización compra el número dentro de Minger, porta el suyo o desvía su número actual? Afecta al proveedor SIP y al alta regulatoria en España.
13. **Despliegue**: ¿nube para las pruebas y despliegue híbrido solo cuando un cliente lo pida? Ver [modelos de despliegue](./deployment.md).
