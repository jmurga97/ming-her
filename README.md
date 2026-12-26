# ming-her

Prueba de concepto de atención telefónica automatizada (nombre de producto provisional: Minger), basada en el monorepo de Qmenut. Un modelo de decisión clasifica cada turno y una política escrita en código elige qué hacer.

Documentación:

- [Índice de producto y notas técnicas](docs/README.md)
- [POC 2 de voz](docs/POC/README.md): plan, contratos, política y pruebas
- [Tu primera llamada al 7000](docs/POC/primera-llamada.md)
- [Soporte a clínicas y línea interna (ACM)](docs/POC/acm.md)
- [Centralita Asterisk](infra/asterisk/README.md)
- [Glosario del dominio](CONTEXT.md)

## Arrancar

Requisitos: Bun 1.4.0 y Node.js 24 LTS (Wrangler).

```sh
bun install
bun run dev
```

Abre http://127.0.0.1:5180. `/` es el inspector de turnos (fase 1) y `/voz` la mesa de supervisión de llamadas.
La API se ejecuta en http://127.0.0.1:8791; Vite redirige `/trpc` hacia ella. Se usan puertos diferentes a Qmenut.
Antes de arrancar, aplica las migraciones con `bun run db:migrate:local` y crea `apps/api/.dev.vars`. El binding de Workers AI se ejecuta en Cloudflare también en desarrollo, así que Wrangler necesita una sesión de Cloudflare (`wrangler login`).

| Variable de `apps/api/.dev.vars`                       | Para qué                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------ |
| `JEV_API_KEY`                                          | Jev (TypeSafe)                                               |
| `LLM_SECRET`                                           | Autentica al Custom LLM de ElevenLabs                        |
| `VOICE_SECRET`                                         | Protege `/voice/*`; la línea interna no consulta nada sin él |
| `BRAIN_URL`, `BRAIN_CLINIC_TOKEN`, `BRAIN_STAFF_TOKEN` | Ming Brain, para las líneas de [ACM](docs/POC/acm.md)        |

Las llamadas reales necesitan además Docker y `.env.voice` (copia de `.env.example`).

## Estructura

- `apps/web`: React 19 + Vite, rutas por archivos con TanStack Router y consultas con TanStack Query + tRPC.
- `apps/api`: Cloudflare Worker local, API tRPC, endpoint de ElevenLabs, control de voz (`src/voice`), bindings D1 `DB` y Workers AI `AI`.
- `apps/voice`: proceso de medios en Python (Pipecat + Asterisk ARI).
- `infra/asterisk` y `compose.yaml`: centralita local.
- `packages/db`: cliente Drizzle y directorio de esquemas compartidos.
- `apps/web/scripts/smoke.ts`: comprobación de la conexión a través del proxy web.

El contrato de la API se comparte por tipos mediante `@ming-her/api/router`. No se incluye código del servidor en el navegador.
La web tiene la base SPA del admin de Qmenut; no incluye paquetes de autenticación ni permisos.

## Bloque de decisiones (fase 1)

`POST /v1/chat/completions` es el "Custom LLM" del agente de ElevenLabs. No hay ningún LLM: Jev (`jev-1.13.0`) juzga la intención, el departamento, si hay inyección y el nivel de frustración. Después `apps/api/src/agent/policy.ts` aplica los umbrales y elige una línea fija o un tool call (`transfer_call`, `end_call`). Cada turno queda guardado en la tabla `turns` de D1; los contadores son `SELECT action, COUNT(*) FROM turns GROUP BY action`.

Crea `apps/api/.dev.vars` con `JEV_API_KEY=...` y `LLM_SECRET=...`, que es el secreto que ElevenLabs enviará como API key. Después:

```sh
bun run --cwd apps/api check:policy   # política sin red
bun run --cwd apps/api scenarios      # escenarios contra Jev; requiere bun run dev
```

## Cambiar el esquema

Añade las tablas SQLite en `packages/db/src/schema/` y expórtalas desde `index.ts`.
Después ejecuta:

```sh
bun run db:generate --name <nombre>
bun run db:migrate:local
```

Drizzle Kit genera SQL y metadatos en `apps/api/migrations/`; conserva ambos en Git.
Wrangler aplica las migraciones a D1 local. No edites migraciones ya aplicadas ni uses `drizzle-kit push`.
D1 persiste los datos en `apps/api/.wrangler/state/`, ignorado en Git.
El identificador D1 de `wrangler.jsonc` es un marcador local: sustituirlo y configurar el despliegue corresponde a una etapa posterior.

## Comprobaciones

```sh
bun run build
bun run check
bun run lint
bun run smoke # Con bun run dev ejecutándose en otra terminal
bun run --cwd apps/api check:policy
bun run --cwd apps/api check:voice
bun run --cwd apps/api check:inspector
```

Las pruebas de `apps/voice` están en [pruebas y medición](docs/POC/pruebas-y-medicion.md).

`check` genera antes los tipos del Worker y el árbol de rutas para funcionar desde una instalación limpia.

## Formato y linter

Se reutilizan sin cambios las reglas de `.oxlintrc.jsonc` y `.oxfmtrc.jsonc` de Qmenut.
Qmenut actualmente usa Oxlint con tipos y reglas de arquitectura, y Oxfmt para TypeScript, React y JSON.
`prettier.config.js` mantiene sus opciones: 2 espacios, comillas dobles, punto y coma, comas finales y ancho 120.
Se omite el plugin de Astro porque este proyecto no tiene una landing Astro.

```sh
bun run format
bun run format:check
```

## Referencias

- [tRPC: adaptador Fetch para Workers](https://trpc.io/docs/server/adapters/fetch)
- [TanStack Router con Vite](https://tanstack.com/router/latest/docs/framework/react/installation/with-vite)
- [Drizzle con D1](https://orm.drizzle.team/docs/get-started/d1-new)
- [D1: desarrollo local](https://developers.cloudflare.com/d1/best-practices/local-development/)
