#!/bin/sh
# Runs on nginx container start (/docker-entrypoint.d). Refuses to start without credentials.
set -e
if [ -z "$BASIC_AUTH_USER" ] || [ -z "$BASIC_AUTH_PASSWORD" ]; then
  echo "BASIC_AUTH_USER and BASIC_AUTH_PASSWORD must be set" >&2
  exit 1
fi
htpasswd -bcB /etc/nginx/.htpasswd "$BASIC_AUTH_USER" "$BASIC_AUTH_PASSWORD"
