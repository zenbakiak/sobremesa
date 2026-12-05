#!/usr/bin/env bash
# Deploys one commit's CI images on this Pi (docs/despliegue.md#despliegue-automático). It is the forced command of
# the CI deploy key in ~/.ssh/authorized_keys, so the commit arrives in SSH_ORIGINAL_COMMAND; by hand:
# deploy/deploy.sh <full sha>. After `up` it checks server, app and worker; if they fail, it goes back to the last
# commit that passed. Prints no logs: the CI output of a public repo is public.
# All in braces so bash reads the whole script before `git checkout` rewrites this file.
{
  set -euo pipefail
  sha=${SSH_ORIGINAL_COMMAND:-${1:-}}
  [[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo "usage: deploy.sh <full commit sha>" >&2; exit 2; }
  cd "$(dirname "$(readlink -f "$0")")/.."
  grep -q '^IMAGE_PREFIX=.' .env || { echo "set IMAGE_PREFIX in .env (docs/despliegue.md)" >&2; exit 2; }
  exec 9>deploy/.lock
  flock 9 # one deploy at a time
  last=deploy/.last-good

  up() {
    git -c advice.detachedHead=false checkout -q --detach "$1" &&
      IMAGE_TAG=$1 docker compose pull -q &&
      IMAGE_TAG=$1 docker compose up -d --no-build
  }

  healthy() {
    for _ in $(seq 36); do # 3 minutes
      if curl -fsS -o /dev/null "http://$(docker compose port server 8090 2>/dev/null)/api/health" 2>/dev/null &&
        curl -fsS -o /dev/null "http://$(docker compose port app 3000 2>/dev/null)/" 2>/dev/null &&
        docker compose exec -T worker node -e \
          "fetch('http://127.0.0.1:8091/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))" \
          2>/dev/null; then
        return 0
      fi
      sleep 5
    done
    return 1
  }

  prev=$(cat "$last" 2>/dev/null || true)
  echo "deploying $sha (last good: ${prev:-none})"
  git fetch -q origin
  if up "$sha" && healthy; then
    echo "$sha" >"$last"
    # Unused images older than a week; the running ones stay, and an older :<sha> is pulled again on rollback.
    docker image prune -af --filter until=168h >/dev/null || echo "::warning::image prune failed" >&2
    echo "deployed $sha"
    exit 0
  fi
  echo "::error::$sha failed its health check" >&2
  docker compose ps --format '{{.Service}}: {{.Status}}' >&2
  if [[ -n $prev ]]; then
    echo "rolling back to $prev" >&2
    if up "$prev" && healthy; then echo "rolled back to $prev" >&2; else echo "::error::rollback to $prev failed too" >&2; fi
  fi
  exit 1
}
