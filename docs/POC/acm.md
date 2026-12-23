# ACM: soporte a clínicas y línea interna

Dos escenarios sobre el mismo Worker. Los datos de empresa salen de Ming Brain, que vive en su propio repositorio.

| Línea             | Extensión                     | Quién llama | Qué hace                                                                                   |
| ----------------- | ----------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `clinic`, soporte | 7000, si se elige en el panel | Clínicas    | Da fechas, anota problemas, pasa las urgencias a una persona y responde sobre el catálogo. |
| `staff`, interna  | 7001, solo desde 1002 y 1003  | Empleados   | Responde sobre todo lo que su usuario de Ming Brain puede ver.                             |

## Quién decide cada cosa

1. El modelo de decisión clasifica el turno. La política resuelve inyección, urgencia, despedida, petición de persona, fechas y problemas con frases fijas.
2. Si es una pregunta sobre la empresa, el Worker busca en Ming Brain y el modelo juzga si los fragmentos ya contienen la respuesta.
3. Si la contienen, `gpt-oss-20b` la redacta y el modelo de decisión comprueba que esté respaldada. Todo ocurre dentro del turno.
4. Si hay que calcular, combinar o buscar mejor, el agente avisa, pone música y llama a `ask` de Ming Brain, que razona.
5. Si nada responde, lo dice y ofrece una persona.

El árbol de decisión del panel muestra qué camino siguió cada turno, sus fuentes y sus tiempos.

## Puesta en marcha

1. Con Ming Brain desplegado, crear los usuarios de las dos líneas: `bun run --cwd apps/api connect:brain <dirección de Ming Brain>`. Pide el token de un administrador, guarda los de las líneas en `apps/api/.dev.vars` y comprueba sus permisos.
2. Añadir `VOICE_SECRET` a `apps/api/.dev.vars` (`openssl rand -hex 32`).
3. El mismo `VOICE_SECRET` en `.env.voice`. Sin él, la línea interna no consulta nada.
4. Reiniciar `bun run dev` y reconstruir los contenedores: `docker compose --env-file .env.voice up -d --build`.

`ask` necesita `ANTHROPIC_API_KEY` en Ming Brain. Sin ella solo funcionan las respuestas cortas.

## Modelo de decisión

`DECISION_MODEL` en `wrangler.jsonc` admite `jev`, `clef`, `clef-flash` y `clef-2`. `bun run --cwd apps/api compare` los mide con los turnos de `scripts/decision-cases.json`. Resultado del 23 de diciembre de 2026, con 44 turnos escritos por nosotros y tiempos desde un portátil:

| Modelo       | Aciertos | Mediana | p95    |
| ------------ | -------- | ------- | ------ |
| `jev`        | 44/44    | 147 ms  | 228 ms |
| `clef-2`     | 42/44    | 117 ms  | 283 ms |
| `clef`       | 41/44    | 162 ms  | 288 ms |
| `clef-flash` | 40/44    | 194 ms  | 444 ms |

Los cuatro aciertan casi todo, así que la muestra no basta para elegir por calidad. Hay que repetirla con transcripciones reales.

## Límites

- **Las fechas y el aviso abierto son ficticios** (`clinicFile`). Leer fechas reales exige un directorio de clientes y verificar quién llama.
- **Un problema anotado es un evento en D1.** No llega a ningún sistema de tickets de ACM.
- **La línea interna usa un único usuario.** Cualquiera con el teléfono 1002 o 1003 oye lo mismo. Permisos por persona exigen un PIN o un token por extensión.
- **Un servicio desplegado necesitará un service binding.** Dos Workers de la misma cuenta no se llaman por su dirección `workers.dev`.
