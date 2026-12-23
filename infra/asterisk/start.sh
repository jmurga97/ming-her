#!/bin/sh
set -eu

for secret in "${ARI_PASSWORD:?}" "${SIP_CALLER_PASSWORD:?}" "${SIP_REVIEWER_PASSWORD:?}" "${SIP_SALES_PASSWORD:?}"; do
    case "$secret" in
        *[!A-Za-z0-9._-]*) echo "Use letters, digits, dots, underscores or hyphens for the local SIP and ARI passwords." >&2; exit 1 ;;
    esac
done

umask 077
PBX_CONTAINER_IP=$(hostname -i | awk '{print $1}')
export PBX_CONTAINER_IP
for config in ari pjsip; do
    envsubst < "/opt/ming/templates/$config.conf" > "/etc/asterisk/$config.conf"
done
exec /usr/sbin/asterisk -f -vv
