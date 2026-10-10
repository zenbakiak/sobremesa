# The harness contract: agents and humans use these targets, nothing else.
.PHONY: setup dev-server dev-worker dev-web test check build

# Local accounts created by `make setup`:
#   dashboard http://127.0.0.1:8090/_/  superuser  admin@sobremesa.local / sobremesa123
#   web       http://127.0.0.1:3000/entrar  admin   admin@sobremesa.local / sobremesa123
#   worker    superuser from PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD in .env
-include .env

setup:            ## install deps and create the local accounts above
	test -f .env || cp .env.example .env
	pnpm install
	cd server && go run . superuser upsert admin@sobremesa.local sobremesa123
	cd server && go run . admin upsert admin@sobremesa.local sobremesa123
	cd server && go run . superuser upsert "$(PB_SUPERUSER_EMAIL)" "$(PB_SUPERUSER_PASSWORD)"

dev-server:       ## PocketBase on :8090, dashboard at /_/ (schema edits become migrations)
	cd server && go run . serve --http=127.0.0.1:8090

dev-worker:       ## embeddings + imports (reads ../.env)
	pnpm dev:worker

dev-web:          ## Next.js on :3000
	pnpm dev:web

test:             ## all tests: Go (unit + API against a real in-memory server) and node:test
	cd server && go vet ./... && go test -cover ./...
	pnpm test

check: test       ## what CI runs: tests + typecheck + web build
	pnpm typecheck
	pnpm --filter @sobremesa/web build

build:
	docker compose build
