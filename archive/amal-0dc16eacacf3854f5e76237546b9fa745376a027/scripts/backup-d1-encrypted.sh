#!/usr/bin/env bash
set -Eeuo pipefail

ENVIRONMENT="${1:-}"
DATABASE="${2:-}"
OUTPUT_DIR="${3:-${RUNNER_TEMP:-/tmp}/amal-d1-backups}"

case "${ENVIRONMENT}:${DATABASE}" in
  staging:amal-staging|production:amal-production) ;;
  *)
    echo "::error::Refusing unknown D1 backup target: ${ENVIRONMENT}/${DATABASE}"
    exit 2
    ;;
esac

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN is required}"
: "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID is required}"
: "${AMAL_BACKUP_ENCRYPTION_KEY:?AMAL_BACKUP_ENCRYPTION_KEY is required}"

if ! [[ "${AMAL_BACKUP_ENCRYPTION_KEY}" =~ ^[A-Fa-f0-9]{64}$ ]]; then
  echo "::error::AMAL_BACKUP_ENCRYPTION_KEY must contain exactly 64 hexadecimal characters."
  exit 2
fi

mkdir -p "${OUTPUT_DIR}"
chmod 700 "${OUTPUT_DIR}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)-${BASHPID}"
PLAIN="${OUTPUT_DIR}/amal-${ENVIRONMENT}-${STAMP}.sql"
ENCRYPTED="${OUTPUT_DIR}/amal-${ENVIRONMENT}-${STAMP}.sql.amal.enc"
trap 'rm -f "${PLAIN}"' EXIT

echo "Checking remote D1 target metadata for ${ENVIRONMENT}..."
INFO="$(pnpm --filter @amal/backend exec wrangler d1 info "${DATABASE}" --env "${ENVIRONMENT}" 2>&1)" || {
  printf '%s\n' "${INFO}"
  echo "::error::Unable to inspect remote D1 database ${DATABASE}."
  exit 1
}
printf '%s\n' "${INFO}"
# Wrangler 3.114.17's `d1 info` output does not expose a backend
# version field. Verify the exact database name AND immutable D1 UUID
# declared in wrangler.toml instead of grepping for a nonexistent field.
case "${ENVIRONMENT}:${DATABASE}" in
  staging:amal-staging) EXPECTED_DATABASE_ID="b6870cc2-4bb6-407e-a38b-01bd36b8ee3d" ;;
  production:amal-production) EXPECTED_DATABASE_ID="3393dfa5-40e0-4fed-8e8c-54deeeff8472" ;;
  *) echo "::error::Unknown D1 target."; exit 2 ;;
esac
if ! grep -Fq "${DATABASE}" <<<"${INFO}" || ! grep -Fq "${EXPECTED_DATABASE_ID}" <<<"${INFO}"; then
  echo "::error::D1 metadata does not match the pinned database name and UUID; export blocked."
  exit 1
fi

echo "Discovering exportable tables without touching the live schema..."
SCHEMA_JSON="$(pnpm --filter @amal/backend exec wrangler d1 execute "${DATABASE}" --remote --env "${ENVIRONMENT}" --json --command "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> '_cf_KV' ORDER BY name")"
mapfile -t ALL_TABLES < <(jq -r '.[0].results[]?.name // empty' <<<"${SCHEMA_JSON}")
mapfile -t VIRTUAL_TABLES < <(jq -r '.[0].results[]? | select((.sql // "") | test("^CREATE VIRTUAL TABLE"; "i")) | .name' <<<"${SCHEMA_JSON}")

for virtual_table in "${VIRTUAL_TABLES[@]}"; do
  if [[ "${virtual_table}" != "catalog_search_fts" ]]; then
    echo "::error::Unsupported virtual table detected: ${virtual_table}. Backup stopped without changing the database."
    exit 1
  fi
done

TABLE_ARGS=()
TABLE_COUNT=0
for table in "${ALL_TABLES[@]}"; do
  case "${table}" in
    sqlite_*|_cf_KV) continue ;;
  esac
  skip_table=false
  for virtual_table in "${VIRTUAL_TABLES[@]}"; do
    if [[ "${table}" == "${virtual_table}" || "${table}" == "${virtual_table}_"* ]]; then
      skip_table=true
      break
    fi
  done
  if [[ "${skip_table}" == false ]]; then
    TABLE_ARGS+=(--table "${table}")
    TABLE_COUNT=$((TABLE_COUNT + 1))
  fi
done

if [[ ${TABLE_COUNT} -eq 0 ]]; then
  echo "::error::No ordinary D1 tables were discovered; backup stopped."
  exit 1
fi

echo "Exporting ${TABLE_COUNT} ordinary D1 tables. Derived FTS5 index will be rebuilt from catalog source tables during restore."
pnpm --filter @amal/backend exec wrangler d1 export "${DATABASE}" --remote --env "${ENVIRONMENT}" --output "${PLAIN}" "${TABLE_ARGS[@]}"
test -s "${PLAIN}"

echo "Encrypting D1 export with AES-256-GCM..."
node scripts/d1-backup-crypto.mjs encrypt "${PLAIN}" "${ENCRYPTED}"
test -s "${ENCRYPTED}"
rm -f "${PLAIN}"
trap - EXIT

(
  cd "${OUTPUT_DIR}"
  sha256sum "$(basename "${ENCRYPTED}")" > "$(basename "${ENCRYPTED}").sha256"
)

echo "Encrypted backup ready: $(basename "${ENCRYPTED}")"
