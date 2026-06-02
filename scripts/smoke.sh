#!/usr/bin/env sh
# Smoke test for a running rafi stack.
#   - waits for the API health check
#   - logs in (admin/changeme) and extracts the access token
#   - lists orders with a Bearer token and asserts HTTP 200
#
# Dependency-light: needs only `curl` and a POSIX shell. Uses `jq` if present,
# otherwise falls back to grep/sed for token extraction.
set -e

BASE_URL="${BASE_URL:-http://localhost:3000}"
HEALTH_URL="$BASE_URL/health"
LOGIN_URL="$BASE_URL/api/v1/auth/login"
ORDERS_URL="$BASE_URL/api/v1/orders"

USERNAME="${SMOKE_USERNAME:-admin}"
PASSWORD="${SMOKE_PASSWORD:-changeme}"

TIMEOUT_SECS="${SMOKE_TIMEOUT:-60}"
SLEEP_SECS=2

pass() { printf '✓ %s\n' "$1"; }
fail() { printf '✗ %s\n' "$1" >&2; exit 1; }

# ── 1. Wait for health ────────────────────────────────────────────────────────
printf '… waiting for %s (up to %ss)\n' "$HEALTH_URL" "$TIMEOUT_SECS"
elapsed=0
while :; do
  if curl -fsS -o /dev/null "$HEALTH_URL" 2>/dev/null; then
    pass "health: $HEALTH_URL is up"
    break
  fi
  if [ "$elapsed" -ge "$TIMEOUT_SECS" ]; then
    fail "health: $HEALTH_URL not ready after ${TIMEOUT_SECS}s"
  fi
  sleep "$SLEEP_SECS"
  elapsed=$((elapsed + SLEEP_SECS))
done

# ── 2. Login + extract accessToken ────────────────────────────────────────────
LOGIN_BODY=$(
  curl -fsS -X POST "$LOGIN_URL" \
    -H 'Content-Type: application/json' \
    -d "{\"username\":\"$USERNAME\",\"password\":\"$PASSWORD\"}"
) || fail "login: request to $LOGIN_URL failed"

if command -v jq >/dev/null 2>&1; then
  TOKEN=$(printf '%s' "$LOGIN_BODY" | jq -r '.accessToken // empty')
else
  # Grab the accessToken value from the JSON without jq.
  TOKEN=$(
    printf '%s' "$LOGIN_BODY" \
      | grep -o '"accessToken"[[:space:]]*:[[:space:]]*"[^"]*"' \
      | sed 's/.*:[[:space:]]*"\([^"]*\)".*/\1/'
  )
fi

if [ -z "$TOKEN" ]; then
  fail "login: no accessToken in response: $LOGIN_BODY"
fi
pass "login: obtained access token"

# ── 3. List orders (authenticated) — assert HTTP 200 ──────────────────────────
STATUS=$(
  curl -sS -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer $TOKEN" \
    "$ORDERS_URL"
) || fail "orders: request to $ORDERS_URL failed"

if [ "$STATUS" = "200" ]; then
  pass "orders: GET $ORDERS_URL -> 200"
else
  fail "orders: GET $ORDERS_URL -> $STATUS (expected 200)"
fi

printf '\n✓ smoke test passed\n'
