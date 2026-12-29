#!/bin/sh
# Genera /tmp/config.json y /tmp/nginx.conf con las variables del ambiente y arranca nginx. Falla si falta una.
#   SV_IDP_EMISOR        URL pública del realm (https://auth.<dominio>/realms/sisventas)
#   SV_IDP_CLIENTE_ID    cliente OIDC público
#   SV_PRIMENG_LICENCIA  opcional: clave de PrimeUI; sin ella PrimeNG muestra un aviso
set -eu

# Los valores van a un JSON y a la CSP: se rechaza todo lo que pudiera cerrar una comilla o agregar una directiva.
validar() {
  if ! printf '%s' "$2" | grep -Eqx "$3" || [ "$(printf '%s' "$2" | wc -l)" -ne 0 ]; then
    echo "arranque: $1 falta o no es válida" >&2
    exit 1
  fi
}
validar SV_IDP_EMISOR "${SV_IDP_EMISOR:-}" 'https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._~-]+)*'
validar SV_IDP_CLIENTE_ID "${SV_IDP_CLIENTE_ID:-}" '[A-Za-z0-9._-]+'
if [ -n "${SV_PRIMENG_LICENCIA:-}" ]; then
  validar SV_PRIMENG_LICENCIA "$SV_PRIMENG_LICENCIA" '[A-Za-z0-9+/=._:-]+'
fi

printf '{"idpEmisor":"%s","idpClienteId":"%s","primengLicencia":"%s"}\n' \
  "$SV_IDP_EMISOR" "$SV_IDP_CLIENTE_ID" "${SV_PRIMENG_LICENCIA:-}" > /tmp/config.json

SV_IDP_ORIGEN=$(printf '%s' "$SV_IDP_EMISOR" | cut -d/ -f1-3)
export SV_IDP_ORIGEN
# shellcheck disable=SC2016 # envsubst recibe el nombre literal
envsubst '${SV_IDP_ORIGEN}' < /etc/nginx/sv.conf.template > /tmp/nginx.conf

exec nginx -c /tmp/nginx.conf -g 'daemon off;'
