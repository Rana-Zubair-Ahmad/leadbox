#!/usr/bin/env bash
# LeadBox API smoke test.
#
# Registers a fresh organization and exercises the core CRM flow end to end:
# auth → leads → notes → tasks → WhatsApp (dev simulate) → convert → deals →
# analytics/billing/settings reads → tenant isolation → auth rejection.
#
# Usage:  ./scripts/smoke-test.sh [API_BASE]
#         API_BASE defaults to http://localhost:3001/api/v1
# Needs:  curl, jq, a running API with MongoDB + Redis, WHATSAPP_DEV_MODE=true.
# Exits non-zero if any check fails.

set -uo pipefail

B="${1:-http://localhost:3001/api/v1}"
STAMP="$(date +%s)"
PW="Smoke1234"
TOK=""
# Results go to a file because many calls run inside $(...) subshells.
RESULTS="$(mktemp)"
trap 'rm -f "$RESULTS"' EXIT

command -v jq >/dev/null || { echo "jq is required (brew install jq)"; exit 2; }

# call METHOD PATH EXPECTED_STATUS [JSON_BODY] → prints body to stdout
call() {
  local method=$1 path=$2 expect=$3 body=${4:-}
  local args=(-s -w $'\n%{http_code}' -X "$method" "$B$path" -H "Content-Type: application/json")
  [ -n "$TOK" ] && args+=(-H "Authorization: Bearer $TOK")
  [ -n "$body" ] && args+=(-d "$body")
  local res code
  res=$(curl "${args[@]}")
  code=$(tail -n1 <<<"$res")
  if [ "$code" = "$expect" ]; then
    echo pass >>"$RESULTS"; printf '  \033[32m✓\033[0m %-6s %-42s %s\n' "$method" "$path" "$code" >&2
  else
    echo fail >>"$RESULTS"; printf '  \033[31m✗\033[0m %-6s %-42s %s (expected %s)\n' "$method" "$path" "$code" "$expect" >&2
  fi
  sed '$d' <<<"$res"
}

register() { # email org → access token
  TOK="" call POST /auth/register 201 \
    "{\"firstName\":\"Smoke\",\"lastName\":\"Test\",\"email\":\"$1\",\"password\":\"$PW\",\"organizationName\":\"$2\"}" >/dev/null
  TOK="" call POST /auth/login 200 "{\"email\":\"$1\",\"password\":\"$PW\"}" | jq -r '.tokens.accessToken'
}

echo "LeadBox smoke test → $B"
echo "Health"
call GET /health 200 >/dev/null

echo "Auth"
TOK=$(register "smoke$STAMP@example.test" "Smoke Co $STAMP")
USER_ID=$(call GET /auth/me 200 | jq -r '.id // .user.id')
call GET /pipelines 200 >/dev/null

echo "Leads"
LEAD_ID=$(call POST /leads 201 '{"firstName":"Ali","lastName":"Khan","phone":"+923001234567","email":"ali@example.test","company":"Acme"}' | jq -r '.id')
call GET "/leads?limit=5" 200 >/dev/null
call POST "/leads/$LEAD_ID/notes" 201 '{"content":"Called, interested"}' >/dev/null
call GET "/leads/$LEAD_ID/activities" 200 >/dev/null
call GET /leads/metrics 200 >/dev/null

echo "Tasks"
call POST /tasks 201 "{\"title\":\"Follow up\",\"leadId\":\"$LEAD_ID\",\"assignedTo\":\"$USER_ID\",\"dueAt\":\"2030-01-01T10:00:00Z\"}" >/dev/null
call GET /tasks/metrics 200 >/dev/null

echo "WhatsApp (dev mode)"
call POST /whatsapp/dev/simulate-inbound 201 '{"from":"+923339998877","body":"Hi, price?","contactName":"Sara"}' >/dev/null
CONVOS=$(call GET /whatsapp/conversations 200 | jq 'length')
[ "$CONVOS" -ge 1 ] && echo "  conversations: $CONVOS" >&2

echo "Convert lead → customer + deal"
call POST "/leads/$LEAD_ID/convert" 201 '{"createDeal":true,"dealTitle":"Acme deal"}' >/dev/null
call GET /customers 200 >/dev/null
call GET /deals 200 >/dev/null

echo "Analytics, billing, settings"
for p in /analytics/overview /analytics/funnel /billing/subscription /billing/plans \
         /templates /audit-logs /users /roles /organizations/me; do
  call GET "$p" 200 >/dev/null
done

echo "Security"
OTHER=$(register "other$STAMP@example.test" "Other Co $STAMP")
TOK="$OTHER" call GET "/leads/$LEAD_ID" 404 >/dev/null   # other org can't see the lead
TOK="" call GET /leads 401 >/dev/null                      # no token rejected

PASS=$(grep -c pass "$RESULTS")
FAIL=$(grep -c fail "$RESULTS")
echo
if [ "$FAIL" -eq 0 ]; then
  printf '\033[32mAll %d checks passed\033[0m\n' "$PASS"
else
  printf '\033[31m%d failed\033[0m, %d passed\n' "$FAIL" "$PASS"
  exit 1
fi
