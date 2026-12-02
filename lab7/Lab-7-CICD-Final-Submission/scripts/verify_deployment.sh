#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8095}"
EXPECTED_SOURCE="${2:-Jenkins}"

echo "Verifying deployment at ${BASE_URL} (expected source: ${EXPECTED_SOURCE})..."
for attempt in $(seq 1 15); do
  if curl -fsS "${BASE_URL}/healthz" >/tmp/healthz.json 2>/dev/null; then
    break
  fi
  echo "Attempt ${attempt}/15: waiting for service..."
  sleep 2
done

HEALTH=$(curl -fsS "${BASE_URL}/healthz")
echo "Health endpoint: ${HEALTH}"
echo "${HEALTH}" | grep -q '"status":"UP"'

INFO=$(curl -fsS "${BASE_URL}/api/info")
echo "Info endpoint: ${INFO}"
echo "${INFO}" | grep -q "\"deploySource\":\"${EXPECTED_SOURCE}\""
echo "Deployment verified successfully."

