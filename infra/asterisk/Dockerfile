FROM alpine:3.24 AS hold-music
RUN apk add --no-cache asterisk-sounds-moh

FROM fedora:45
RUN dnf -y --setopt=install_weak_deps=False install 'asterisk-24.*' asterisk-pjsip gettext-envsubst hostname \
    && dnf clean all \
    && test -f /usr/lib64/asterisk/modules/chan_websocket.so \
    && mkdir -p /run/asterisk /var/lib/asterisk \
    && chown asterisk:asterisk /run/asterisk /var/lib/asterisk
COPY --from=hold-music /usr/share/asterisk/moh/ /usr/share/asterisk/moh/
COPY --chown=asterisk:asterisk config/ /etc/asterisk/
COPY templates/ /opt/ming/templates/
COPY --chmod=755 start.sh /opt/ming/start.sh
USER asterisk
ENTRYPOINT ["/opt/ming/start.sh"]
