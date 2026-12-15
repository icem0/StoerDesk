#!/bin/sh
# The real visitor address behind a reverse proxy (WP-M60-02).
#
# Behind Caddy, Traefik or another nginx every request reaches this container
# from the address of that proxy. Without this file the API saw one address for
# every visitor, so all of them shared one rate-limit bucket (5 sign-ins per
# minute for the whole installation). With WEB_TRUSTED_PROXIES set, nginx takes
# the visitor address from the header of those proxies — and only from them, so
# a visitor can never choose an address by sending the header itself.
#
#   WEB_TRUSTED_PROXIES=172.16.0.0/12,10.0.0.0/8   the networks of the proxies
#   WEB_REAL_IP_HEADER=X-Forwarded-For              or CF-Connecting-IP
#
# Empty WEB_TRUSTED_PROXIES writes an empty file: the behaviour of before.
# The nginx image runs this script from /docker-entrypoint.d/ before it renders
# the templates; the file lands in conf.d/, which nginx reads at http level.

set -eu

out=${REAL_IP_CONF:-/etc/nginx/conf.d/00-real-ip.conf}
proxies=${WEB_TRUSTED_PROXIES:-}
header=${WEB_REAL_IP_HEADER:-X-Forwarded-For}

: > "$out"

if [ -z "$proxies" ]; then
  exit 0
fi

case "$header" in
  *[!A-Za-z0-9-]*|'')
    echo "15-real-ip: WEB_REAL_IP_HEADER='$header' is no header name" >&2
    exit 1
    ;;
esac

for net in $(printf '%s' "$proxies" | tr ',' ' '); do
  case "$net" in
    *[!0-9A-Fa-f.:/]*)
      echo "15-real-ip: '$net' in WEB_TRUSTED_PROXIES is no address or network" >&2
      exit 1
      ;;
    0.0.0.0/0|::/0)
      echo "15-real-ip: warning: WEB_TRUSTED_PROXIES trusts every address ('$net'); any visitor can choose the address the API sees" >&2
      ;;
  esac

  printf 'set_real_ip_from %s;\n' "$net" >> "$out"
done

printf 'real_ip_header %s;\nreal_ip_recursive on;\n' "$header" >> "$out"
