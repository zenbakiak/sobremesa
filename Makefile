# The harness contract: agents and humans use these targets, nothing else.
.PHONY: setup dev dev-server dev-worker dev-web dev-app test check build verificar correos

# Local accounts created by `make setup`:
#   dashboard http://127.0.0.1:8090/_/  superuser  admin@sobremesa.local / sobremesa123
#   web       http://127.0.0.1:3000/entrar  admin   admin@sobremesa.local / sobremesa123
#   app       http://127.0.0.1:3001/entrar  (same users as web)
#   worker    superuser from PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD in .env
-include .env

setup:            ## install deps and create the local accounts above
	test -f .env || cp .env.example .env
	pnpm install
	git config core.hooksPath .githooks
	cd server && go run . superuser upsert admin@sobremesa.local sobremesa123
	cd server && go run . admin upsert admin@sobremesa.local sobremesa123
	cd server && go run . superuser upsert "$(PB_SUPERUSER_EMAIL)" "$(PB_SUPERUSER_PASSWORD)"

dev: worker/node_modules ## server + worker + app together, each log line prefixed; Ctrl-C stops all three
	@trap 'trap - INT TERM; kill 0' INT TERM; \
	$(MAKE) --no-print-directory dev-server 2>&1 | awk '{ print "[server] " $$0; fflush() }' & \
	$(MAKE) --no-print-directory dev-worker 2>&1 | awk '{ print "[worker] " $$0; fflush() }' & \
	$(MAKE) --no-print-directory dev-app    2>&1 | awk '{ print "[app]    " $$0; fflush() }' & \
	wait

dev-server:       ## PocketBase on :8090, dashboard at /_/ (schema edits become migrations)
	cd server && go run . serve --http=127.0.0.1:8090

dev-worker: worker/node_modules ## embeddings + imports (reads ../.env)
	pnpm dev:worker

worker/node_modules:
	pnpm install

dev-web:          ## Next.js on :3000
	pnpm dev:web

dev-app:          ## new web (apps/sobremesa-app) on :3001
	pnpm dev:app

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
