#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"

json_get() {
  node -e "let data=''; process.stdin.on('data', c => data += c); process.stdin.on('end', () => console.log(JSON.parse(data)$1));"
}

echo "Creating deployment..."
CREATE_RESPONSE="$(
  curl -s -X POST "$BASE_URL/deployments" \
    -H "Content-Type: application/json" \
    -d '{"model":"model-a"}'
)"
echo "$CREATE_RESPONSE"

DEPLOYMENT_ID="$(printf '%s' "$CREATE_RESPONSE" | json_get ".deployment_id")"

echo
echo "Checking initial provisioning state..."
curl -s "$BASE_URL/deployments/$DEPLOYMENT_ID"
echo

echo
echo "Waiting for scheduler to promote deployment..."
sleep 12

READY_RESPONSE="$(curl -s "$BASE_URL/deployments/$DEPLOYMENT_ID")"
echo "$READY_RESPONSE"

API_KEY="$(printf '%s' "$READY_RESPONSE" | json_get ".api_key")"

echo
echo "Calling completions..."
curl -s -X POST "$BASE_URL/v1/$DEPLOYMENT_ID/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $API_KEY" \
  -d '{"prompt":"hello from the curl smoke test"}'
echo

echo
echo "Querying usage..."
curl -s "$BASE_URL/usage?api_key=$API_KEY&from=2026-01-01T00:00:00.000Z&to=2027-01-01T00:00:00.000Z&group_by=model"
echo

echo
echo "Terminating deployment..."
curl -s -X DELETE "$BASE_URL/deployments/$DEPLOYMENT_ID"
echo
