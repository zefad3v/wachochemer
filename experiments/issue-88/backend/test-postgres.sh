#!/bin/sh
set -eu
cd "$(dirname "$0")"
password=$(openssl rand -hex 24)
image=postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325
container=$(docker run --rm -d -p 127.0.0.1::5432 -e "POSTGRES_PASSWORD=$password" "$image")
trap 'docker stop "$container" >/dev/null' EXIT
for attempt in $(seq 1 45); do
  if docker exec "$container" pg_isready -q -h 127.0.0.1 -U postgres; then
    port=$(docker port "$container" 5432/tcp)
    ISSUE88_DATABASE_URL="postgresql://postgres:$password@$port/postgres" node --test
    exit
  fi
  sleep 1
done
docker logs "$container" >&2
exit 1
