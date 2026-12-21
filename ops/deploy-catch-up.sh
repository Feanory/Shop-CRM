#!/bin/bash
# Deploys the `production` branch when Coolify missed its webhook.
#
# GitHub sends the webhook once. If the server is off at that moment (power cut, night sleep),
# the commit is never deployed. Cron runs this script every 10 minutes on the server: it compares
# the running containers with the branch and asks Coolify to deploy when they differ.
#
# Setup: see "Missed deploys" in README.md.
set -euo pipefail

REPO=${REPO:-https://github.com/Feanory/Shop-CRM.git}
BRANCH=${BRANCH:-production}
COOLIFY_URL=${COOLIFY_URL:-http://127.0.0.1:8000}
TOKEN_FILE=${TOKEN_FILE:-$HOME/.config/crm-deploy/token}
STATE_FILE=${STATE_FILE:-$HOME/.local/state/crm-deploy/state}
APP_UUID=${APP_UUID:?set APP_UUID to the uuid of the application in Coolify}
# A commit whose build keeps failing must not be rebuilt forever.
MAX_ATTEMPTS=3

log() { echo "$(date '+%F %T') $*"; }

wanted=$(timeout 30 git ls-remote "$REPO" "refs/heads/$BRANCH" | cut -f1)
if [[ ! $wanted =~ ^[0-9a-f]{40}$ ]]; then
  log "cannot read $BRANCH from GitHub, will retry"
  exit 1
fi

# Coolify tags the images it builds with the commit: <app>_web:<sha>.
image=$(docker ps --filter "label=coolify.applicationUuid=$APP_UUID" \
  --filter label=com.docker.compose.service=web --format '{{.Image}}' | head -n 1)
running=${image##*:}
if [[ ! $running =~ ^[0-9a-f]{40}$ ]]; then
  log "cannot tell which commit is running (image: ${image:-none}), nothing done"
  exit 1
fi

mkdir -p "$(dirname "$STATE_FILE")"
if [[ $running == "$wanted" ]]; then
  rm -f "$STATE_FILE"
  exit 0
fi

seen='' attempts=0
if [[ -f $STATE_FILE ]]; then
  read -r seen attempts <"$STATE_FILE" || true
fi

# First sight of this commit: the webhook deploy is probably running right now, give it one round.
if [[ $seen != "$wanted" ]]; then
  echo "$wanted 0" >"$STATE_FILE"
  log "running ${running:0:7}, $BRANCH is ${wanted:0:7}: waiting one round for the webhook"
  exit 0
fi

if ((attempts >= MAX_ATTEMPTS)); then
  log "gave up on ${wanted:0:7} after $attempts attempts, check the deployment log in Coolify"
  exit 1
fi

echo "$wanted $((attempts + 1))" >"$STATE_FILE"
# The header goes through stdin, so the token does not show up in the process list.
printf 'header = "Authorization: Bearer %s"\n' "$(<"$TOKEN_FILE")" |
  curl --config - --silent --show-error --fail --max-time 30 --output /dev/null \
    --request POST "$COOLIFY_URL/api/v1/deploy?uuid=$APP_UUID"
log "running ${running:0:7}, asked Coolify to deploy ${wanted:0:7} (attempt $((attempts + 1)))"
