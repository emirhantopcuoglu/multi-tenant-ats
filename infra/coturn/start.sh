#!/bin/sh
# Runs instead of the image's entrypoint, which asks an outside service for the public IP and passes
# every argument, the secret too, through eval.
set -eu

self="$(hostname -i)"
exec turnserver --log-file=stdout -c /etc/coturn/turnserver.conf \
  --static-auth-secret="$TURN_SECRET" --realm="$TURN_REALM" \
  --listening-ip="$self" --relay-ip="$self" --allowed-peer-ip="$self"
