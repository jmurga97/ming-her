# Conclusiones de Aircall para Minger

La investigación de interfaz se conserva en [estudio de Aircall](../aircall/aircall-interview-case-study.md). Este documento recoge qué aprendimos para la estrategia y el diseño de Minger.

## Qué muestra Aircall como referente

Aircall combina telefonía, usuarios/equipos, números, colas y enrutamiento, seguimiento en vivo, historial, analítica, grabación/transcripción, integraciones y capas de IA. La cuenta de prueba también expuso un modelo comercial por usuario/licencia, número, plan, add-ons y uso, con configuración separada entre administración, operación e IA. Ver la investigación para precios, características, flujos y sus límites de evidencia.

La observación principal para el proyecto no es copiar un panel o añadir un agente conversacional. Aircall ofrece una plataforma de operaciones telefónicas amplia; Minger explora automatizar un trabajo sectorial completo conectándose a la telefonía y los sistemas del cliente.

## Implicaciones para la solución

1. **El modelo de decisión es la tesis, pero no basta como foso.** Aircall ya ofrece preguntas de intake con ramas, transferencia por frustración y simulaciones; parte de ese control existe. Lo que Aircall no muestra es una decisión auditable por turno: su comportamiento se reparte entre texto libre (guion, guías) e interruptores. La defensa potencial es esa trazabilidad más plantillas verticales, conectores mantenidos, operación y resultados demostrables.
2. **El hueco central es decisión → ejecución → confirmación.** En el código actual, reservar una cita solo selecciona una intención y devuelve una frase; no escribe en una agenda. Decir “te paso ahora” tampoco demuestra que la transferencia ocurrió ni que alguien respondió.
3. **La trazabilidad debe distinguir selección, solicitud y éxito.** Una fila en `turns` acredita que se registró un turno, no que se creó una cita. Hace falta enlazar llamada, turno, decisión, operación, acuse externo y resultado.
4. **Resolver estado y fallos antes de perseguir una voz libre.** Confirmación, corrección de datos, doble petición, reintento, interrupción, timeout y herramienta caída afectan más a la confianza que la variación de redacción. La redacción guiada se puede comparar después con frases fijas.
5. **La autoridad no se delega a la confianza del modelo.** El backend valida permisos, campos, estado actual, confirmación e idempotencia. Jev y un eventual verificador aportan señales, no garantías de verdad.
6. **Asterisk debe justificarse por un flujo concreto.** Para ciertos clientes bastaría un desvío o SIP gestionado. Una llamada de consulta con dos tramos, puente, estado y retorno al agente sí justifica probar Asterisk, pero no obliga a convertirlo en componente de todas las instalaciones.
7. **Vender repetibilidad y operación.** Un escenario reutilizable debería empaquetar políticas, pruebas, conectores, criterios de escalado, onboarding y medición. La hipótesis es reducir el coste marginal por clínica.
8. **Comparar contra una línea base competente.** Probar las mismas situaciones con el workflow nativo del proveedor y con Jev + política, usando guardas y herramientas equivalentes. Medir acciones correctas completadas, errores/duplicados, recuperación, p95 de voz completa, coste por trabajo terminado y esfuerzo de mantenimiento.
9. **El número es el centro de la configuración.** Aircall permite elegir país, tipo y prefijo y comprar el número en dos pasos dentro del panel; enrutamiento, IA y analítica cuelgan de él. Para Minger, dar de alta un número (o desviar el del cliente) debería ser parte del alta, no una tarea externa. Con un proveedor SIP como Twilio o Telnyx se pueden buscar y comprar números por API; en España hace falta documentación regulatoria.
10. **Configurar por resultado, no por pantalla.** El editor de agentes de Aircall tiene once áreas (perfil, audio, guion, acciones, conocimiento, intake, transferencia, memoria, simulaciones, número, rendimiento) y no muestra qué hace falta para la primera llamada útil. Juan se perdió en esa configuración. Las plantillas en capas de Minger deberían reducir el alta a rellenar los datos de la organización y ver pasar los escenarios.

## Otros referentes

El mercado converge en el mismo diseño que Her: flujos deterministas para transacciones y LLM para entender y hablar. Eso valida la tesis y a la vez indica que no es un territorio vacío. Cifras de diciembre de 2026, casi todas declaradas por las propias empresas.

| Empresa           | Enfoque                                                                                                                                                       | Tracción conocida                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ElevenLabs Agents | Agent Workflows: grafo visual, subagentes, nodos de herramienta garantizados, simulaciones. Las condiciones entre nodos las evalúa el LLM en lenguaje natural | 600 M$ ARR (sept. 2026), 55% de grandes empresas, 15 M conversaciones/semana; Deutsche Telekom, Revolut, Stripe, Admiral (aseguradora). Quejas: precio, rigidez del stack |
| Rasa (CALM)       | El LLM emite órdenes acotadas; flujos deterministas. Plataforma para desarrolladores                                                                          | 30 M$ en 2024, ~18–21 M$ de ingresos; Adobe, Orange, Dell, AmEx. Quejas: curva de aprendizaje, infraestructura propia, documentación de CALM                              |
| PolyAI            | Flujos fijos para reservas y pagos; cinco salvaguardas de plataforma activas por defecto (junio 2026)                                                         | 86 M$ en diciembre de 2025                                                                                                                                                |
| Parloa            | Agentes de voz para grandes empresas, integración con SAP                                                                                                     | 350 M$ en enero de 2026 (~3.000 M$ de valoración); Swiss Life, Deutsche Telekom, Decathlon                                                                                |
| Sierra, Decagon   | Agentes de atención para grandes empresas                                                                                                                     | Decagon ~4.500 M$ de valoración                                                                                                                                           |

Casi toda la evidencia de resultados (40% de resolución de Deutsche Telekom con Rasa, fallos del 18% al 3,5%, 15 M conversaciones) es del proveedor; no se encontraron mediciones independientes.

Frente a ElevenLabs Agents, lo propio de Her sería: decisión reproducible (la misma entrada da la misma decisión, explicable a un auditor), confirmación según riesgo con umbrales calibrados, plantillas sectoriales, conectores y servicio gestionado con medición de resolución.

Fuentes: [ElevenLabs Agent Workflows](https://elevenlabs.io/docs/eleven-agents/customization/agent-workflows), [valoración de ElevenLabs](https://www.aiaffairs.com/markets/elevenlabs-22-billion-valuation-300-million-employee-tender/), [ingresos empresariales de ElevenLabs](https://superpowerdaily.com/posts/elevenlabs-hires-openai-sales-leader-as-enterprise-revenue-reaches-55), [Rasa en TechCrunch](https://techcrunch.com/2024/02/14/rasa-an-enterprise-focused-dev-platform-for-conversational-genai-raises-30m/), [Rasa en TrustRadius](https://www.trustradius.com/products/rasa/reviews/all), [salvaguardas de PolyAI](https://docs.poly.ai/releases/notes/26.06), [PolyAI sobre flujos](https://poly.ai/blog/ai-agent-hallucinations-guardrails), [Parloa en Sacra](https://sacra.com/c/parloa/), [Parloa (Macha)](https://www.getmacha.com/blog/parloa-complete-guide), [ranking de startups de voz](https://newmarketpitch.com/blogs/news/ai-voice-agents-top-startups-fundraising), [Dialogflow release notes](https://docs.cloud.google.com/dialogflow/docs/release-notes).

Genesys es una plataforma de centro de contacto empresarial con décadas en el mercado que ya enruta voz, chat y mensajería bajo flujos diseñados por el negocio, con bots basados en intenciones. La idea omnicanal con flujos controlados no es nueva; la diferencia que Minger explora es el segmento (organizaciones pequeñas con servicio gestionado) y los juicios tipados con probabilidades en lugar de un NLU entrenado por cliente. Esta comparación no está investigada como la de Aircall; verificarla antes de usarla.

## Siguiente recorrido recomendado en las notas

Una llamada debería completar una reserva en una agenda simulada, aceptar una corrección, evitar duplicados, verificar que la agenda la guardó y comunicar fielmente el resultado. Después probar transferencia fallida, español y redacción guiada. El primer resultado debería ser una acción de negocio confirmada, no solo una clasificación correcta.

## Límites de la comparación

El análisis Aircall se hizo sobre una cuenta de prueba casi vacía: se exploraron pantallas y flujos de configuración, pero no se compraron planes, iniciaron llamadas, activaron agentes ni instalaron integraciones. Los detalles de Aircall no prueban arquitectura interna ni desempeño del proveedor. La comparación anterior es una conclusión de producto, no un benchmark ejecutado.
