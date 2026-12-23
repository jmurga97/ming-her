# Ensayo pendiente con teléfonos SIP

Completar estas casillas durante una sesión en la misma Wi-Fi. Se necesitan dos terminales y auriculares. El segundo terminal puede pasar de 1002 a 1003 entre escenarios. Para llamar al agente hacen falta la clave de Deepgram y el Worker con Jev. La llamada directa entre extensiones solo necesita Asterisk.

## Preparar el equipo

- [ ] Comprobar que `PBX_LAN_IP` en `.env.voice` sigue siendo la IPv4 Wi-Fi del ordenador. Seguir el arranque y el alta de cuentas de la [guía de telefonía](../../infra/asterisk/README.md).
- [ ] Registrar el cliente como **1001** y al supervisor como **1002** con UDP 5060 y PCMU o PCMA. Verificar ambos contactos con `docker compose --env-file .env.voice exec asterisk asterisk -rx 'pjsip show contacts'`.
- [ ] Llamar de **1001 a 1002**. Decir una frase distinta desde cada extremo y pedir al otro que la repita. Colgar desde 1001. Repetir y colgar desde 1002.

## Probar el agente en 7000

- [ ] **Seguros, aprobación.** Elegir Cobros de seguros en el [panel](http://127.0.0.1:5180/voz). Desde 1001 pedir que revisen el justificante. En 1002 escuchar el resumen y decir una frase reconocible. En 1001 debe oírse música durante toda la consulta. Autorizar en el panel y comprobar que el cliente oye el resultado y el plazo de 15 minutos. Preguntar por el recibo otra vez y comprobar que 1002 no vuelve a sonar.
- [ ] **Seguros, rechazo.** Abrir otra llamada y rechazar la revisión con una nota privada reconocible. El cliente debe oír el rechazo y la vía de revisión. Confirmar con quien escucha en 1001 que la nota y la conversación del supervisor permanecieron privadas.
- [ ] **Ausencia y abandono.** Dejar sonar 1002 sin contestar. Repetir contestando sin decidir hasta que venza el plazo. Comprobar que vuelve al cliente con el trámite pendiente. Repetir colgando desde 1001 durante la espera y después del clic, antes de oír la respuesta.
- [ ] **Recepción y ventas.** Registrar 1003, seleccionar Recepción de ventas y llamar de nuevo al 7000. Decir «Soy el primo de Juan» y esperar una aclaración. Pedir ventas, rechazar el primer intento y atender el segundo. Confirmar audio en ambos sentidos y comprobar que el agente deja de intervenir al unirse los canales.
- [ ] **Turnos y cierre.** Hablar con una pausa breve e interrumpir el saludo. Contrastar las intervenciones con los turnos finales de la ficha. Tras cada cuelgue comprobar `core show channels` y `bridge show all` en Asterisk.
- [ ] **Segunda centralita, si está disponible.** Configurar su extensión de ventas como destino, repetir la transferencia y anotar qué extensión contestó.

## Registrar resultados

Para cada prueba anotar fecha, ID de llamada, escenario, terminales y códec, qué oyó cada persona y la secuencia de eventos del panel. Si algo falla, anotar el primer paso que falla y los canales o puentes que quedan abiertos. Mantener las contraseñas fuera del acta. La [matriz de aceptación](pruebas-y-medicion.md) incluye los criterios S1–S6, R1–R4 y T1–T5.
