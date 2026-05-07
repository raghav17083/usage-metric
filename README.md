# PrimaLabs Usage-Based API Platform

Small TypeScript + Express + Postgres service that simulates a usage-based API platform.

## Setup & Run

Use Node 20:

```bash
nvm use
npm install
cp .env.example .env
npm run db:up
npm run migrate
npm run dev
```

The API runs on `http://localhost:3000` by default.

Useful commands:

```bash
npm test
npm run typecheck
npm run build
npm run smoke
```

If Postgres says `superuser password is not specified`, make sure you are
starting it through this repo's compose file with `npm run db:up`, not a direct
`docker run postgres`. For a bad first container attempt, reset the local
database container and volume:

```bash
npm run db:reset
```

## Example Flow

Create a deployment:

```bash
curl -s -X POST http://localhost:3000/deployments \
  -H 'Content-Type: application/json' \
  -d '{"model":"model-a"}'
```

Poll the deployment after about 10 seconds:

```bash
curl -s http://localhost:3000/deployments/<deployment_id>
```

For this screener, deployment management endpoints are intentionally
unauthenticated because `GET /deployments/:id` is how the generated API key is
returned. A production version would protect these endpoints with tenant/admin
auth and would not expose API keys from a public lookup URL.

Call completions with the returned API key:

```bash
curl -s -X POST http://localhost:3000/v1/<deployment_id>/completions \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <api_key>' \
  -d '{"prompt":"hello from PrimaLabs"}'
```

Query usage:

```bash
curl -s 'http://localhost:3000/usage?api_key=<api_key>&from=2026-01-01T00:00:00.000Z&to=2027-01-01T00:00:00.000Z&group_by=model'
```

## Data Model

1. `deployments` stores the lifecycle state for each dedicated endpoint.  The `provisioning_due_at` column makes provisioning durable: the app can restart and still know which deployments should become ready. `api_key` and `endpoint_url` are null until the deployment is ready.

2. `usage_events` stores one row per successful completion request. The row includes the API key, deployment id, model, token counts, and timestamp so usage can be aggregated by tenant key, model, or time window.

This schema is intentionally small but supports the important multi-tenant questions: each API key owns usage, each event is tied to a deployment and model, and time indexes support billing queries.

## Provisioning Design

Provisioning is handled by a DB-backed in-process scheduler. Creating a deployment inserts a `provisioning` row with `provisioning_due_at = now() + 10 seconds`. A worker polls every second and promotes due rows to `ready`, writing the API key, endpoint URL, and `ready_at`.

This avoids relying on `setTimeout`, whose callbacks are lost on process restart. In production, the same state transition would likely move to a durable queue or workflow system such as BullMQ, SQS workers, Temporal, or a Kubernetes-backed provisioning controller.

## Scaling Metering To 10,000 Requests/Second

The synchronous insert is acceptable for this screener, but at 10,000 requests/second I would decouple metering from the request path:

- Emit usage events to Kafka, Kinesis, SQS, or another durable log.
- Batch writes into partitioned usage tables by time and tenant key.
- Add idempotency keys so retries do not double-charge.

## What I Would Do Differently With More Time

- Add request schema validation with a small library such as Zod.
- Add OpenAPI documentation.
- Separate test and dev databases in Docker Compose.
- Add structured logging and request ids.
- Move provisioning to a real queue/worker process, instead of inprocess setInterval()

## Tradeoffs

- Raw SQL over an ORM keeps the code transparent for an interview.
- The scheduler runs in-process to keep setup simple, but stores all scheduling state in Postgres so it is restart-safe.
- Rate limiting uses persisted usage rows instead of Redis. That is simple and testable, but Redis or an API gateway would be better at high volume.
- Cost is calculated at query time from raw usage. That is accurate for this scale; production billing would use rollups.

## AI Assistance

AI assistance was used for planning and scaffolding of the project. I steered the rest of code as per the requirements. 
