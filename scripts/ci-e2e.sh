#!/usr/bin/env bash
# CI에서 별도 체크아웃한 public-api로만 실행한다.
set -euo pipefail
frontend=$PWD
cd "$1"
export COMPOSE_PROJECT_NAME="frontend-test-$(openssl rand -hex 8)"
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  docker compose down --volumes
}
trap cleanup EXIT
docker compose up -d --wait --wait-timeout 120
key=$(openssl rand -base64 32)
MFA_SECRET_ENCRYPTION_KEY="$key" SPRING_PROFILES_ACTIVE=local ./gradlew --no-daemon bootRun >boot.log 2>&1 &
pid=$!
unset key
curl --silent --show-error --fail --retry 90 --retry-connrefused --retry-delay 2 --max-time 5 --retry-max-time 200 http://localhost:8080/actuator/health >/dev/null
kill -0 "$pid"
for port in 4110 4111 4120 4121; do
  origin="http://localhost:$port"
  headers=$(curl -fsS -D - -o /dev/null -X OPTIONS http://localhost:8080/users/me \
    -H "Origin: $origin" -H 'Access-Control-Request-Method: GET' \
    -H 'Access-Control-Request-Headers: authorization,x-trace-id' | tr -d '\r')
  grep -Fxi "access-control-allow-origin: $origin" <<<"$headers"
  for field in 'methods GET' 'headers authorization' 'headers x-trace-id'; do
    grep -Eiq "^access-control-allow-${field% *}:[[:space:]]*([^,]+,[[:space:]]*)*${field#* }[[:space:]]*(,|$)" <<<"$headers" ||
      { echo "CORS 실패 $origin $field" >&2; exit 1; }
  done
done
(cd "$frontend" && pnpm test:e2e)
