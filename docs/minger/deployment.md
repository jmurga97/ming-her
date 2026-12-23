# Modelos de despliegue: nube, local e híbrido

Análisis del 9 de diciembre de 2026. Nada está construido; es una propuesta para decidir más adelante.

## La restricción que manda

Jev se consume como API en la nube (TypeSafe y pasarelas como OpenRouter o Vercel); no consta una versión instalable. El STT y el TTS candidatos también son servicios en la nube. Por tanto, **un despliegue 100 % local no es posible hoy sin sustituir Jev** y usar STT/TTS locales, con peor calidad en español y más hardware. “Local” en la práctica significa **híbrido**: telefonía, audio, conectores y trazas en la red del cliente; juicios y voz en la nube.

## Comparación

| Modelo      | Qué va dónde                                                                                                       | A favor                                                                                                                                                                | En contra                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 100 % nube  | Asterisk, Pipecat, política, base de datos y conectores en nuestra nube; llamadas por DID o desvío                 | Una sola instalación que mantener; actualizaciones inmediatas; alta rápida; multicliente natural                                                                       | Si cae internet del cliente o la nube, no hay servicio; no llega a la central interna ni a sistemas locales sin VPN; latencia mayor; datos fuera del país |
| Híbrido     | En la oficina: Asterisk, conector a la central y a sistemas locales, trazas. En la nube: Jev, STT, TTS, plantillas | Habla con la central y extensiones por la red interna; llega a bases de datos locales (Saint, Profit…); el audio y los datos sensibles se quedan; modo degradado local | Hay que instalar y mantener equipos en cada cliente; electricidad y hardware del cliente; actualizaciones remotas; más soporte                            |
| 100 % local | Todo en la oficina, con modelos locales                                                                            | Funciona sin internet; residencia total de datos                                                                                                                       | No es posible con Jev hoy; STT/TTS locales peores en español; hardware con GPU; cada instalación es un proyecto                                           |

Recomendación: **una sola base de código y dos formas de desplegarla**. Los mismos contenedores (Asterisk, Pipecat, política, conectores) se ejecutan en nuestra nube o en un equipo del cliente; la configuración decide qué va dónde. Las pruebas de concepto empiezan en la nube; el primer despliegue híbrido se hace cuando un cliente lo necesite, no antes.

### Regla de diseño: Her nunca es el único camino

Si falla internet, la nube, Jev o el STT, la central del cliente debe seguir enrutando como antes (grupo de timbrado, operadora o IVR clásico). En despliegue híbrido, el componente local detecta la caída y devuelve las llamadas a la central. En Venezuela esto es imprescindible por los cortes eléctricos y de conectividad (ver [Venezuela](../venezuela/README.md#riesgos-específicos)).

## Recepcionista con filtrado de llamadas

Caso de uso típico de oficina, no de aseguradora: entender a quién busca quien llama, preguntar a esa persona si atiende y transferir o tomar recado.

```mermaid
sequenceDiagram
  participant C as Quien llama
  participant H as Her
  participant E as Extensión interna
  C->>H: "Quiero hablar con Carlos de compras"
  H->>H: Juicio: persona = Carlos (directorio de la organización)
  H->>C: "Un momento, por favor" (espera con música)
  H->>E: Llama a la extensión de Carlos
  H->>E: "Te llama Ana, de Ferretería X, por un pedido. ¿Te la paso?"
  E->>H: "Dile que no estoy"
  H->>H: Juicio sobre la respuesta: aceptar / no disponible / recado / devolver luego
  H->>C: "Carlos no está disponible. ¿Quiere dejarle un recado?"
```

- La respuesta de la persona interna es otro turno que Jev juzga con una pregunta cerrada (aceptar, no disponible, tomar recado, devolver la llamada), y la política decide. También puede responder por teclado (1 = pasar, 2 = no estoy).
- Si la extensión no contesta en N segundos, Her vuelve con quien llama y ofrece recado.
- Her nunca dice que la persona rechazó la llamada; solo que no está disponible.
- Técnicamente: Asterisk pone a quien llama en un puente con música, ARI origina la llamada a la extensión y, si acepta, une ambos canales. Asterisk ya tiene un filtrado clásico (grabar el nombre y preguntar a la extensión); la versión con juicio y resumen es nueva. No se encontró una implementación de referencia; el proyecto abierto AVA (agente de voz para Asterisk/FreePBX) puede servir para ver cómo maneja transferencias. [AVA](https://docsearch.algolia.com/mcp/docs/repo/hkjarral/ava-ai-voice-agent-for-asterisk), [Asterisk 22 con agentes de IA](https://callsphere.ai/blog/vw1d-asterisk-22-ai-agent-integration-2026.md).

Formas de conectarse a la central del cliente:

1. **Her como troncal o extensión SIP de la central existente** (FreePBX, Issabel, 3CX, Asterisk): la central envía las llamadas a Her y Her transfiere de vuelta a extensiones. Se respeta la instalación del cliente.
2. **Her como la central** en oficinas pequeñas sin centralita IP: nuestro Asterisk gestiona extensiones y líneas.

Ambas son más simples con un componente local: las extensiones están en la red interna.

## Módulos por organización

Algunas organizaciones necesitarán conectar sistemas propios (en Venezuela, sistemas administrativos como Saint o Profit Plus, a menudo sin API). La plataforma ya prevé **conectores** con contrato propio (ver [contrato de conectores](./business-and-measurement.md#contrato-de-conectores-propuesto)). Un módulo por organización sería:

- un conector que implementa operaciones del contrato (por ejemplo `search_customer`, `check_availability`) contra el sistema del cliente;
- opcionalmente, preguntas, reglas y frases de la capa de organización de la plantilla.

**MCP** encaja como forma estándar de exponer esos conectores: cada sistema publica herramientas con esquema y hay muchos servidores ya hechos. Con una condición: en Her **la política elige qué herramienta llamar y con qué datos validados**; el LLM no recibe la lista de herramientas para decidir por su cuenta. MCP es el enchufe, no quien decide.

Cada módulo corre aislado (proceso o contenedor propio, con sus credenciales). En despliegue híbrido puede leer la base de datos local del cliente, algo que desde la nube exigiría abrir la red del cliente.

No construir un sistema de plugins genérico hasta tener el segundo cliente que lo necesite: el primer conector se escribe a mano detrás del contrato.
