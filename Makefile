# The harness contract: agents and humans use these targets, nothing else.
.PHONY: setup dev dev-server dev-worker dev-web dev-app dev-cache test check build verificar correos

# Local accounts created by `make setup`:
#   dashboard http://127.0.0.1:8090/_/  superuser  admin@sobremesa.local / sobremesa123
#   web       http://127.0.0.1:3000/entrar  admin   admin@sobremesa.local / sobremesa123
#   app       http://127.0.0.1:3001/entrar  (same users as web)
#   worker    superuser from PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD in .env
-include .env

# Valkey for `make dev` only when ENABLE_CACHE=true (PRD-22); otherwise both are empty and `make dev` is unchanged.
# `$()` keeps the leading space, so each expands right after the `&` / `;` it follows.
CACHE_CONTAINER = sobremesa-dev-cache
ifeq ($(ENABLE_CACHE),true)
DEV_CACHE = $() $(MAKE) --no-print-directory dev-cache 2>&1 | awk '{ print "[cache]  " $$0; fflush() }' &
DEV_CACHE_STOP = $() docker stop $(CACHE_CONTAINER) >/dev/null 2>&1;
endif

setup:            ## install deps and create the local accounts above
	test -f .env || cp .env.example .env
	pnpm install
	git config core.hooksPath .githooks
	cd server && go run . superuser upsert admin@sobremesa.local sobremesa123
	cd server && go run . admin upsert admin@sobremesa.local sobremesa123
	cd server && go run . superuser upsert "$(PB_SUPERUSER_EMAIL)" "$(PB_SUPERUSER_PASSWORD)"

dev: worker/node_modules ## server + worker + app (+ cache if ENABLE_CACHE=true), each log line prefixed; Ctrl-C stops all
	@trap 'trap - INT TERM;$(DEV_CACHE_STOP) kill 0' INT TERM; \
	$(MAKE) --no-print-directory dev-server 2>&1 | awk '{ print "[server] " $$0; fflush() }' & \
	$(MAKE) --no-print-directory dev-worker 2>&1 | awk '{ print "[worker] " $$0; fflush() }' & \
	$(MAKE) --no-print-directory dev-app    2>&1 | awk '{ print "[app]    " $$0; fflush() }' &$(DEV_CACHE) \
	wait

dev-server:       ## PocketBase on :8090, dashboard at /_/ (schema edits become migrations)
	cd server && go run . serve --http=127.0.0.1:8090

dev-worker: worker/node_modules ## embeddings + imports (reads ../.env)
	pnpm dev:worker

worker/node_modules:
	pnpm install

dev-cache:        ## Valkey on 127.0.0.1:6379 with the production flags (Docker, in memory, removed on stop)
	@test -n "$(CACHE_PASSWORD)" || { echo "dev-cache: set CACHE_PASSWORD in .env" >&2; exit 1; }
	docker run --rm --name $(CACHE_CONTAINER) -p 127.0.0.1:6379:6379 valkey/valkey:8.1-alpine \
	  valkey-server --maxmemory 128mb --maxmemory-policy allkeys-lru --io-threads 1 --save "" --appendonly no \
	  --requirepass "$(CACHE_PASSWORD)"

dev-web:          ## Next.js on :3000
	pnpm dev:web

dev-app:          ## new web (apps/sobremesa-app) on :3001; shows MAIL_CONTACT from .env as the contact address
	NEXT_PUBLIC_CONTACT_EMAIL="$(MAIL_CONTACT)" NEXT_PUBLIC_GA_MEASUREMENT_ID="$(GA_MEASUREMENT_ID)" \
	NEXT_PUBLIC_POSTHOG_KEY="$(POSTHOG_KEY)" NEXT_PUBLIC_POSTHOG_HOST="$(POSTHOG_HOST)" \
	NEXT_PUBLIC_FACEBOOK_APP_ID="$(FACEBOOK_APP_ID)" \
	POSTHOG_KEY="$(POSTHOG_KEY)" POSTHOG_HOST="$(POSTHOG_HOST)" pnpm dev:app

test:             ## all tests: Go (unit + API against a real in-memory server) and node:test
	cd server && go vet ./... && go test -cover ./...
	pnpm test
	pnpm --filter @sobremesa/app --if-present test

correos:          ## the 21 static HTML mails (3 layouts × 7) in docs/diseno/emails/html; images from PUBLIC_APP_URL
	cd server && PUBLIC_APP_URL="$(PUBLIC_APP_URL)" MAIL_CONTACT="$(MAIL_CONTACT)" go run . mail export

verificar:        ## what every agent runs before finishing: guard + lint on changed files, make test, typecheck
	scripts/agentes/verificar.sh

check: test       ## what CI runs: tests + typecheck + lint + builds of both webs
	pnpm typecheck
	pnpm --filter @sobremesa/app --if-present lint
	pnpm --filter @sobremesa/app --if-present format:check
	pnpm --filter @sobremesa/web build
	pnpm --filter @sobremesa/app --if-present build

build:
	docker compose build
