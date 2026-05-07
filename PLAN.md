# PrimaLabs Usage-Based API Platform Plan

## Summary
Build a small, API-only Node.js 20 + TypeScript + Express service backed by Postgres. Keep the design easy to explain: route handlers validate HTTP input, services hold business rules, repositories hold SQL, and migrations define the schema.

The repo is initialized in `/Users/raghavrathi/primalabs`, including this `PLAN.md`, `README.md`, tests, migrations, and local setup scripts.

## Key Changes
- Scaffold with `npm`, TypeScript, Express, `pg`, `vitest`, and `supertest`.
- Add `.nvmrc` with Node `20.20.2`, `engines.node >=20`, and README setup using `nvm use`.
- Add Docker Compose for Postgres only, plus `.env.example` with `DATABASE_URL`.
- Add raw SQL migrations and a simple migration runner.
- Add concise JSDoc comments on exported handlers, services, repositories, and scheduler functions.
- Add a durable in-process scheduler worker:
  - Deployments are created as `provisioning` with `provisioning_due_at = now() + 10 seconds`.
  - The worker polls due deployments every second.
  - Due deployments are promoted to `ready` in Postgres and receive `endpoint_url` and `api_key`.
  - If the app restarts, due rows are still picked up because the schedule is stored in the database.

## Data Model
- `deployments`: `id`, `model`, `status`, `api_key`, `endpoint_url`, `provisioning_due_at`, `created_at`, `ready_at`, `terminated_at`.
- `usage_events`: `id`, `api_key`, `deployment_id`, `model`, `input_tokens`, `output_tokens`, `created_at`.
- Add indexes for auth, metering, usage aggregation, and scheduler lookup.

## API Behavior
- `POST /deployments`: accepts `{ "model": "model-a" | "model-b" }`, creates provisioning deployment, returns `{ deployment_id, status }`.
- `GET /deployments/:id`: returns current status and includes `endpoint_url`/`api_key` only when ready.
- `DELETE /deployments/:id`: marks deployment as `terminated`; scheduler will not promote terminated rows.
- `POST /v1/:deployment_id/completions`: validates bearer key, deployment state, key match, and 100 req/min/key rate limit; returns mocked tokens and logs successful usage.
- `GET /usage?api_key=xxx&from=<ISO>&to=<ISO>&group_by=day|model`: returns totals, grouped breakdown, and cost using assignment pricing.

## Test Plan
- Deployment lifecycle: create, confirm provisioning, run scheduler tick for due row, confirm ready fields, terminate, confirm blocked completions.
- Durable provisioning: verify a due DB row is promoted without relying on `setTimeout`.
- Completions and metering: auth errors, state errors, successful mocked response, usage event persisted.
- Usage aggregation: seeded events grouped by day/model with correct totals and cost.
- Rate limiting: 101st request within a minute returns `429`.

## README Plan
Include setup/run instructions, data model explanation, durable provisioning design, scaling metering to 10,000 req/sec, future improvements, tradeoffs, and AI assistance disclosure.

## Assumptions
- Use Postgres for runtime storage.
- Use raw SQL migrations and SQL queries, no ORM.
- Use a DB-backed scheduler worker instead of computed readiness or `setTimeout`.
- Keep scope API-only; no frontend.
- Use Node `20.20.2`; do not target Node 12.
