# rafi — convenience wrappers over docker compose.
# Bare `docker compose up` is always enough; these are just sugar.

.PHONY: up down reset logs seed psql tools build dev install

up:            ## Boot the whole stack (db, redis, migrate+seed, api, web)
	docker compose up --build

down:          ## Stop and remove containers
	docker compose down

reset:         ## Nuke volumes (fresh DB) and rebuild
	docker compose down -v && docker compose up --build

logs:          ## Tail logs
	docker compose logs -f

seed:          ## Re-run the seed (idempotent)
	docker compose run --rm migrate

tools:         ## Boot with adminer (db UI on :8081)
	docker compose --profile tools up --build

psql:          ## Open a psql shell
	docker compose exec postgres psql -U rafi -d rafi

install:       ## Install workspace deps locally
	pnpm install

dev:           ## Local hot-reload dev (needs local Postgres+Redis or `make up` first)
	pnpm dev

build:         ## Build all workspaces locally
	pnpm build
