# Documentación de Minger

Este directorio reúne el análisis de producto y la memoria técnica del proyecto `ming-her`. Las notas de otros chats se irán reconciliando aquí.

## Índice

- [POC 2 de voz · Plan de implementación por fases](./POC/README.md)
- [Minger: visión y alcance](./minger/overview.md)
- [Estado implementado y fases](./minger/implementation-status.md)
- [Decisiones y alternativas de Cloud](./minger/decisions-cloud.md)
- [Hipótesis comercial y medición](./minger/business-and-measurement.md)
- [Modelos de despliegue: nube, local e híbrido](./minger/deployment.md)
- [Venezuela: telefonía, contexto y riesgos](./venezuela/README.md)
- [Conclusiones de Aircall para Minger](./minger/aircall-comparison.md)
- [Preguntas abiertas](./minger/open-questions.md)
- [Glosario del dominio](../CONTEXT.md)
- [Estudio de Aircall](./aircall/aircall-interview-case-study.md)
- [Referencia rápida para entrevista](./aircall/interview-quick-reference.md)
- [Catálogo de integraciones observado](./aircall/integration-catalog.md)

## Cómo leer estas notas

- **Implementado** significa que el código del repositorio lo respalda a fecha de 9 de diciembre de 2026. Lo añadido después (voz, supervisión, ACM) está descrito en [POC 2](./POC/README.md).
- **Según notas** significa que aparece en los textos compartidos desde otros chats, pero no necesariamente en el código actual.
- **Propuesto** o **pendiente** significa que no se debe presentar como una decisión tomada.
- Las métricas, precios y límites de Aircall son observaciones de una cuenta de prueba revisada el 29 de octubre de 2026; pueden cambiar y no representan una verificación de uso en producción.

Al incorporar nuevos chats, conservar la fuente y el estado de cada afirmación. Si dos notas se contradicen, registrar ambas como alternativas hasta que Juan confirme cuál prevalece.
