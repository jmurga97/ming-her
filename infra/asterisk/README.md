# Llamar desde un iPhone

La extensión **7000** entrega la llamada a `ming-voice` mediante ARI. El escenario elegido en el panel se aplica al descolgar. Asterisk mantiene el audio de cada interlocutor en un canal independiente y reproduce pistas de espera del paquete `asterisk-sounds-moh`. La telefonía funciona en la LAN. El reconocimiento, la síntesis y Jev necesitan acceso a sus servicios.

## Arrancar

1. En macOS con Docker Desktop define `VOICE_HOST=host.docker.internal` en `.env.voice`. Así el contenedor alcanza el Worker y el puerto ARI publicados en loopback del Mac. En Linux con Docker Engine deja `VOICE_HOST` vacío para usar `127.0.0.1` con el modo de red host del servicio `voice`. [Red de Docker Desktop](https://docs.docker.com/desktop/features/networking/)
2. Desde la raíz, ejecuta `cp -n .env.example .env.voice`. En esa copia, rellena `PBX_LAN_IP` con la IPv4 Wi-Fi del ordenador, por ejemplo `192.168.1.25`. En un Mac con Wi-Fi en `en0` puedes consultarla con `ipconfig getifaddr en0`. Define cuatro contraseñas independientes para SIP y ARI con `openssl rand -hex 16`, añade la clave de Deepgram, que cubre el reconocimiento y la voz. Mantén Jev y la configuración del Worker en `apps/api/.dev.vars`, según el README principal.
3. En una terminal, arranca el panel y el Worker con D1 local.

   ```sh
   bun install
   bun run db:migrate:local
   bun run dev
   ```

4. En otra terminal, desde la raíz, arranca la centralita y el proceso de medios.

   ```sh
   docker compose --env-file .env.voice config --quiet
   docker compose --env-file .env.voice up --build -d
   docker compose --env-file .env.voice logs -f voice
   ```

   Espera el mensaje `Conectado a Stasis ming-voice`. Comprueba la conexión al Worker desde el mismo contenedor.

   ```sh
   docker compose --env-file .env.voice exec voice python -c "import os; from urllib.request import urlopen; print(urlopen(os.environ['CONTROL_URL'] + '/trpc/health', timeout=5).read().decode())"
   ```

   La respuesta debe incluir `"database":"connected"`. Abre el [panel de voz](http://127.0.0.1:5180/voz) en el ordenador.

## Registrar los teléfonos

Conecta los dispositivos a la misma LAN que el ordenador. En un cliente SIP con registro local, como Linphone, añade una cuenta SIP de terceros. Usa `PBX_LAN_IP` como dominio y servidor, puerto **5060**, transporte **UDP**, códec **PCMU** o **PCMA** y el número como usuario e ID de autenticación. La cuenta del supervisor puede estar en un segundo teléfono o en el ordenador con auriculares. Mantén el cliente iOS en primer plano durante la prueba.

| Usuario | Contraseña en `.env.voice` | Función                                             |
| ------- | -------------------------- | --------------------------------------------------- |
| 1001    | `SIP_CALLER_PASSWORD`      | Cliente que llama al 7000                           |
| 1002    | `SIP_REVIEWER_PASSWORD`    | Supervisor que escucha el caso y decide en el panel |
| 1003    | `SIP_SALES_PASSWORD`       | Persona que recibe la transferencia de ventas       |

```sh
docker compose --env-file .env.voice exec asterisk asterisk -rx 'pjsip show contacts'
docker compose --env-file .env.voice exec asterisk asterisk -rx 'moh show files'
```

Debe aparecer un contacto por cuenta registrada y archivos de audio en la clase `default`. Una llamada directa desde 1001 a 1002 permite comprobar registro y audio en ambos sentidos antes de probar el agente. Puedes arrancar solo la centralita con `docker compose --env-file .env.voice up --build -d asterisk` para esa comprobación.

## Dos llamadas de prueba

**Aseguradora.** Selecciona el escenario de seguros en el panel y llama a 7000 desde 1001. Di «He pagado la prima de hogar y quiero revisar el justificante». Comprueba que 1001 oye música mientras 1002 recibe otra llamada. Al contestarla, el supervisor debe oír el resumen del recibo. Abre esa llamada en el panel, coteja el justificante simulado y aprueba o rechaza. El cliente debe escuchar el resultado en la misma llamada. Si 1002 no contesta o vence el plazo de revisión, el agente debe comunicar que el justificante sigue pendiente.

**Recepción.** Registra 1003, cambia al escenario de recepción e inicia otra llamada a 7000. Di «Soy el primo de Carlos, quiero hablar con ventas». Al contestar en 1003, comprueba audio en ambos sentidos con 1001 y que el panel registra la transferencia. La síntesis y el reconocimiento terminan al conectar ambos interlocutores. Si ventas está ocupada o no responde, se comunica la incidencia al cliente.

### Transferir a otra centralita

Si una segunda centralita de laboratorio acepta llamadas SIP del ordenador por su IP de LAN, apunta `SALES_DIAL_STRING` a una extensión de esa centralita. Por ejemplo, para la extensión 230 del equipo 192.168.1.40 usa `PJSIP/sales-peer/sip:230@192.168.1.40:5060` y vuelve a ejecutar `docker compose --env-file .env.voice up -d` entre llamadas. El endpoint de salida `sales-peer` usa UDP y G.711. Si la centralita exige autenticación, provisiona su cuenta SIP y configura `outbound_auth` en ese endpoint según sus credenciales. [Ejemplos de llamadas con PJSIP](https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/Dialing-PJSIP-Channels/)

El agente origina `Local/sales@ming-transfer/n`. El dialplan hace `Dial` y el canal solo contesta cuando responde el destino. A continuación, ARI crea el puente de conversación. El destino se resuelve en Asterisk; cambiarlo mantiene la misma política de recepción.

## Diagnóstico

| Síntoma                                    | Comprobación                                                                                                                                                                                                           |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El teléfono no se registra                 | Revisa la IP y el transporte UDP, permite el acceso a la red local para la app SIP y Docker Desktop, y verifica que la Wi-Fi permite comunicación entre clientes.                                                      |
| Suena pero falta audio en un sentido       | El firewall del ordenador debe permitir UDP 5060 y 10000–10019 desde la LAN. La IPv4 anunciada en `PBX_LAN_IP` debe coincidir con la interfaz alcanzable desde el teléfono.                                            |
| 7000 llama directamente al supervisor      | El dialplan usa 1002 como respaldo si la aplicación Stasis no está registrada. Comprueba los logs de `voice` y el estado de ARI con `docker compose --env-file .env.voice exec asterisk asterisk -rx 'ari show apps'`. |
| Se oye la música pero no entra la consulta | Comprueba que 1002 aparece en `pjsip show contacts` y que su cliente está activo.                                                                                                                                      |

Asterisk anuncia la IP de la LAN en SIP/SDP y Docker publica los puertos de señalización y RTP en esa interfaz. El WebSocket de medios transporta PCM mono de 16 kHz entre Asterisk y `voice`. [NAT y PJSIP](https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/Configuring-res_pjsip-to-work-through-NAT/), [medios por WebSocket](https://docs.asterisk.org/Configuration/Channel-Drivers/WebSocket/), [publicación de puertos en Docker Desktop](https://docs.docker.com/desktop/features/networking/)

Para apagar ambos contenedores ejecuta `docker compose --env-file .env.voice down`. Las trazas de las llamadas permanecen en la D1 de desarrollo.
