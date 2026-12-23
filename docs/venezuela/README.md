# Venezuela: telefonía, contexto y riesgos

Investigación de escritorio del 9 de diciembre de 2026. Nada de esto se ha verificado con operadoras, proveedores ni abogados; casi todas las cifras vienen de páginas comerciales o de prensa. Juan contempla ofrecer el servicio en Venezuela; no hay cliente ni piloto confirmado.

## Cómo llega una llamada venezolana a una instancia en la nube

Hay cuatro caminos. No se excluyen: un cliente puede usar uno para entrar y otro como respaldo.

| Camino                                  | Cómo funciona                                                                                                      | Estado                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Número virtual venezolano (DID +58)     | Un proveedor internacional vende un número de Caracas (0212) u otra ciudad y lo entrega por SIP a nuestro Asterisk | Disponible según proveedores; precios y stock sin verificar                               |
| Desvío del número actual del cliente    | La línea CANTV o el móvil de la empresa desvía las llamadas a ese DID                                              | Depende del coste y fiabilidad del desvío en cada operadora; sin verificar                |
| Gateway en la oficina del cliente       | Un gateway FXO (líneas CANTV analógicas) o GSM (SIM de Movistar, Digitel o Movilnet) convierte la llamada a SIP    | Práctica común en centrales IP; legalidad y homologación sin verificar (ver riesgos)      |
| Troncal SIP de una operadora venezolana | CANTV, Movistar o Digitel entregan las llamadas por SIP                                                            | No se encontró oferta pública; la experiencia de Juan coincide. Puede cambiar (ver abajo) |

### Números virtuales (+58)

- **Telnyx** vende números venezolanos y troncal SIP. Pide nombre, teléfono de contacto y copia de pasaporte o cédula venezolana; su página general de requisitos internacionales menciona dirección local. Precio publicado contradictorio: 1 $ o 12 $ al mes. [Requisitos](https://support.telnyx.com/en/articles/3734973-venezuela-did-requirements), [números](https://telnyx.com/phone-numbers/venezuela).
- **Twilio** publica guía regulatoria para Venezuela: los números locales exigen dirección dentro de la localidad del prefijo (no apartado postal). No se encontró inventario de Caracas. Según su guía de SMS, la portabilidad no está disponible. [Guía regulatoria](https://www.twilio.com/en-us/guidelines/ve/regulatory).
- **DIDWW, Localphone, Buy Local Numbers, Xinix**: anuncian números de Caracas y otras ciudades. Localphone ~12 $/mes; Buy Local Numbers 15,50 $/mes con 2 canales por número. [Localphone](https://www.localphone.com/incoming_numbers/venezuela), [Buy Local Numbers](https://www.buylocalnumbers.com/our-coverage-mj/did-numbers-in-venezuela.html), [Calilio](https://www.calilio.com/blogs/venezuela-virtual-phone-number-providers).

Para quien llama, un DID de Caracas es un número local. Por detrás, la llamada sale del país hacia el proveedor: hay que medir calidad y latencia reales antes de ofrecerlo.

### Troncales SIP locales: por qué podría cambiar

- El 21 de agosto de 2026 la OFAC emitió la Licencia General 61 (sustituida por la 61A el 27 de agosto): autoriza a proveedores estadounidenses a dar bienes, software y servicios para instalar, operar y mantener infraestructura de telecomunicaciones venezolana, incluidas CANTV, Movilnet y CONATEL. La 62 permite negociar contratos de inversión, cuya ejecución requiere otra autorización. [Cleary Gottlieb](https://www.clearygottlieb.com/news-and-insights/publication-listing/ofac-issues-general-licenses-authorizing-activity-in-venezuelan-telecommunications-sector), [OFAC](https://ofac.treasury.gov/recent-actions/20260827), [El Diario](https://eldiario.com/2026/08/21/ofac-inversiones-telecomunicaciones/).
- Telefónica evaluaba vender Movistar Venezuela (Bloomberg, septiembre de 2026). Digitel captó el 85 % del crecimiento neto de líneas móviles en 2025 según CONATEL. [Informes de Expertos](https://www.informesdeexpertos.com/informes/mercado-de-telecomunicaciones-en-venezuela).

Modernización e inversión extranjera hacen plausible que aparezcan troncales SIP, pero no hay fecha. Preguntar directamente a las tres operadoras.

## Riesgos específicos

1. **Electricidad y conectividad.** En el primer trimestre de 2026 Conindustria registró 47 cortes eléctricos no programados (unos cuatro por semana) y el 59 % de las empresas industriales tiene autogeneración parcial. Los apagones tumban nodos y torres y cortan internet y telefonía en las zonas afectadas. [El Diario](https://eldiario.com/2026/09/05/crisis-electrica-venezuela-2/), [NTN24](https://www.ntn24.com/noticias-actualidad/fuerte-bajon-electrico-afecto-varias-regiones-de-venezuela-sectores-de-caracas-miranda-y-la-guaira-registran-prolongadas-interrupciones-del-sistema-639120). Consecuencia: ninguna instalación puede depender solo de Her; la central del cliente debe seguir enrutando sin nosotros (ver [modelos de despliegue](../minger/deployment.md)).
2. **Acceso a proveedores de IA.** A noviembre de 2026, OpenAI y Anthropic excluyen Venezuela de sus regiones admitidas; el gobierno pidió que se levante el bloqueo. No se encontró información sobre ElevenLabs, Deepgram ni TypeSafe (Jev). [Rio Times](https://www.riotimesonline.com/venezuela-seeks-access-chatgpt-claude/). Verificar las condiciones de cada proveedor y, si la empresa que contrata las APIs está fuera de Venezuela y da servicio a clientes venezolanos, consultar a un abogado de sanciones. La GL 61A trata de telecomunicaciones, no de servicios de IA.
3. **Homologación de equipos.** La Providencia Administrativa 217 de CONATEL (Gaceta Oficial 43.208) exige homologación para importar o vender equipos de telecomunicaciones; podría alcanzar a gateways y teléfonos IP. [Confirmado](https://confirmado.com.ve/conatel-exige-homologacion-previa-para-importar-equipos-tecnologicos-en-venezuela/).
4. **Gateways GSM.** Usar SIM en gateways para terminar tráfico internacional es _bypass_ y suele estar prohibido; para recibir llamadas de clientes el riesgo es distinto. No se encontró la norma aplicable ni los términos de uso de Movistar o Digitel. Verificar antes de instalar.
5. **Latencia a la nube.** No hay datos medidos desde Venezuela. Medir el tiempo de ida y vuelta a las regiones candidatas (Miami, Bogotá, São Paulo) desde los operadores del cliente, incluido Starlink, antes de elegir región.

## Sistemas de gestión locales

Las pymes venezolanas usan sistemas administrativos homologados por el SENIAT, sobre todo **Saint**, **Profit Plus**, **Gálac**, **A2** y **Valery**; Odoo con localización venezolana aparece como alternativa. No se encontró documentación pública de API para Saint, Profit Plus ni A2. Gálac anuncia un módulo de sincronización; Valery usa Firebird y hay integraciones hechas leyendo su base de datos directamente. [Mobilvendor](https://mobilvendor.com/en/blogs/sistemas-de-ventas-y-stock), [Gálac (Scribd)](https://es.scribd.com/document/1028537207/GALAC), [tesis sobre Valery](https://repositorioslatinoamericanos.uchile.cl/handle/2250/5193143).

Consecuencia: la integración con estos sistemas será a menudo por base de datos local o ficheros, distinta en cada cliente. Encaja con conectores por organización y con un componente instalado en la red del cliente (ver [modelos de despliegue](../minger/deployment.md#módulos-por-organización)).

## Preguntas abiertas

1. ¿Venezuela va antes o después del piloto en España? ¿Qué sector primero: recepcionista de oficina, salud, seguros?
2. ¿Qué entidad contrata las APIs (España, EE. UU., Venezuela) y qué dicen los términos de cada proveedor sobre clientes venezolanos?
3. ¿Qué proveedor de DID ofrece mejor calidad real hacia Venezuela? Probar al menos dos con llamadas desde CANTV, Movistar y Digitel.
4. ¿Qué cuesta y qué fiabilidad tiene desviar una línea CANTV o un móvil hacia un DID?
5. ¿Alguna operadora ofrece ya troncal SIP o E1 a empresas? Preguntar a comerciales de empresa.
