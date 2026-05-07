# Curl Test Commands

Assumes the API is running at:

```bash
BASE_URL=http://localhost:3000
```

## Health

```bash
curl -s "$BASE_URL/health"
```

## Create Deployment

```bash
curl -s -X POST "$BASE_URL/deployments" \
  -H "Content-Type: application/json" \
  -d '{"model":"model-a"}'
```

Save the returned `deployment_id`, then check status:

```bash
curl -s "$BASE_URL/deployments/<deployment_id>"
```

Deployment management endpoints are unauthenticated in this screener because
the assignment asks `GET /deployments/:id` to return the generated `api_key`
once ready. In production, this would sit behind tenant/admin auth. A GET body,
if sent by a client, is ignored by the API.

After about 10 seconds, the scheduler should return `ready` with `api_key` and `endpoint_url`:

```bash
curl -s "$BASE_URL/deployments/<deployment_id>"
```

## Completion Request

```bash
curl -s -X POST "$BASE_URL/v1/<deployment_id>/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <api_key>" \
  -d '{"prompt":"write a tiny hello world"}'
```

## Expected Error Cases

Missing auth returns `401`:

```bash
curl -i -X POST "$BASE_URL/v1/<deployment_id>/completions" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"missing auth"}'
```

Wrong API key returns `401` or `403` depending on whether the key exists:

```bash
curl -i -X POST "$BASE_URL/v1/<deployment_id>/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer wrong-key" \
  -d '{"prompt":"wrong auth"}'
```

Provisioning or terminated deployments return `409`:

```bash
curl -i -X POST "$BASE_URL/v1/<deployment_id>/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <api_key>" \
  -d '{"prompt":"not ready or terminated"}'
```

## Usage

Group by model:

```bash
curl -s "$BASE_URL/usage?api_key=<api_key>&from=2026-01-01T00:00:00.000Z&to=2027-01-01T00:00:00.000Z&group_by=model"
```

Group by day:

```bash
curl -s "$BASE_URL/usage?api_key=<api_key>&from=2026-01-01T00:00:00.000Z&to=2027-01-01T00:00:00.000Z&group_by=day"
```

## Terminate Deployment

```bash
curl -s -X DELETE "$BASE_URL/deployments/<deployment_id>"
```

## One-Command Smoke Test

With the API running:

```bash
bash scripts/smoke-test.sh
```
