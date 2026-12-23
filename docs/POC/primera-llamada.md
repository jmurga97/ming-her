# Tu primera llamada al 7000

Necesitas el Mac con Docker Desktop en marcha, dos clientes SIP en la misma Wi-Fi y auriculares. Puedes usar el iPhone como cliente y una aplicación SIP en el Mac como supervisor. Ejecuta los comandos desde la carpeta del proyecto.

## 1. Comprueba que los dos teléfonos se oyen

En el Mac, abre el archivo local `.env.voice`. Conserva las contraseñas que ya tiene. Comprueba que `PBX_LAN_IP` coincide con la IP Wi-Fi actual del Mac y que `VOICE_HOST=host.docker.internal`. Si Wi-Fi usa `en0`, este primer comando te muestra la IP:

```sh
ipconfig getifaddr en0
docker compose --env-file .env.voice up --build -d --wait asterisk
docker compose --env-file .env.voice exec asterisk asterisk -rx 'core show version'
```

La centralita usa **Asterisk 24 LTS**. El último comando debe mostrar `Asterisk 24.x`. La versión probada fue **24.0.0**, con audio en ambos sentidos y los recorridos de seguros y ventas verificados con canales internos.

En cada cliente SIP añade una cuenta de terceros. Usa esa IP como servidor y dominio, el puerto **5060**, transporte **UDP** y códec **PCMU** o **PCMA**. En iOS permite el acceso a la red local y mantén la aplicación abierta.

| Equipo     | Usuario e ID de autenticación | Contraseña en `.env.voice` |
| ---------- | ----------------------------- | -------------------------- |
| Cliente    | 1001                          | `SIP_CALLER_PASSWORD`      |
| Supervisor | 1002                          | `SIP_REVIEWER_PASSWORD`    |

Desde **1001 marca 1002**. Contesta, di una frase y pide que te la repitan. Haz lo mismo en sentido contrario y cuelga. Esta parte funciona sin claves de voz. Si no suena, comprueba que aparecen los dos contactos:

```sh
docker compose --env-file .env.voice exec asterisk asterisk -rx 'pjsip show contacts'
```

## 2. Arranca el agente

En `.env.voice`, completa `DEEPGRAM_API_KEY`. Sirve para el reconocimiento y para la voz. `DEEPGRAM_VOICE` permite elegir otra voz de Aura-2; por defecto, `aura-2-silvia-es`. `DEEPGRAM_STT` elige el reconocimiento: `nova-3`, por defecto, o `flux`. El Worker usa `JEV_API_KEY` y `LLM_SECRET` de `apps/api/.dev.vars`.

Si el panel y el Worker ya están en marcha, pasa a la segunda terminal. Para arrancarlos desde cero, deja abierta esta terminal:

```sh
bun install
bun run db:migrate:local
bun run dev
```

En la segunda terminal ejecuta:

```sh
docker compose --env-file .env.voice up --build -d voice
docker compose --env-file .env.voice logs --tail 30 voice
```

Espera a ver **Conectado a Stasis ming-voice**. Si al marcar 7000 suena directamente el 1002, ha entrado la ruta de respaldo. Revisa los logs de `voice` antes de seguir.

## 3. Haz la llamada de seguros

1. En el [panel del Mac](http://127.0.0.1:5180/voz), abre **Entrada y actividad**, elige **Cobros de seguros** y pulsa **Guardar configuración**.
2. Desde 1001 marca **7000**. Tras el saludo di «He pagado la prima de mi seguro de hogar. ¿Pueden revisar el justificante?».
3. En 1001 escucha el aviso y la música. En 1002 contesta, escucha el resumen y di «He comprobado la referencia». Quien está en 1001 debe seguir oyendo solo música durante la consulta.
4. En 1002 di «Sí, dile que en media hora». El agente te leerá la respuesta; di «Sí» cuando termine. También puedes pulsar **Autorizar tramitación** en el panel, que usa el plazo de 15 minutos. En 1001 debe parar la música y oírse la respuesta con el plazo indicado. Di «Gracias, hasta luego».

**La prueba pasa** si el cliente oye el resultado en la misma llamada, la conversación del supervisor permanece privada y en la ficha aparecen, en ese orden, **Justificante autorizado** y **Conversación retomada**. La pestaña **Árbol de decisión** muestra, frase por frase, qué entendió Jev, qué regla se aplicó y cuánto tardó. Si algo falla, apunta el ID de la llamada, el primer paso que falló y qué oyó cada persona.

**Para probar ventas**, cambia el segundo terminal a la cuenta **1003** con `SIP_SALES_PASSWORD`. Guarda **Recepción de ventas** en el panel. Haz una llamada nueva al 7000 y di «Quiero hablar con ventas». Al atender en 1003 debéis poder hablar en ambos sentidos y la ficha debe mostrar **Transferencia atendida**.

Para apagar el laboratorio, cuelga, ejecuta `docker compose --env-file .env.voice down` y pulsa Ctrl+C en la terminal de `bun run dev`. Para probar rechazo, ausencia del supervisor y cuelgues, sigue el [checklist SIP](TODO-SIP.md).
