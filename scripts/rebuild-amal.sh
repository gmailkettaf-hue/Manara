#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
MANIFEST="${ROOT_DIR}/amal-rebuild.json"
TARGET="${1:-${ROOT_DIR}/amal-source}"
RUN_CHECKS="${MANARA_RUN_CHECKS:-1}"

fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
info() { printf '\n==> %s\n' "$*"; }

command -v git >/dev/null 2>&1 || fail "Git is required."
command -v node >/dev/null 2>&1 || fail "Node.js 22 is required."
command -v corepack >/dev/null 2>&1 || fail "Corepack is required (included with supported Node.js distributions)."
[[ -f "$MANIFEST" ]] || fail "Manifest not found: $MANIFEST"

SOURCE_URL="$(node -e 'const m=require(process.argv[1]); process.stdout.write(m.source.repository)' "$MANIFEST")"
SOURCE_SHA="$(node -e 'const m=require(process.argv[1]); process.stdout.write(m.source.commit)' "$MANIFEST")"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[[ "$NODE_MAJOR" == "22" ]] || fail "Expected Node.js 22; found $(node --version)."

if [[ -e "$TARGET" ]]; then
  if [[ -n "$(find "$TARGET" -mindepth 1 -maxdepth 1 -print -quit 2>/dev/null)" ]]; then
    fail "Target exists and is not empty: $TARGET. Choose a new path or move it aside; the script will not overwrite user files."
  fi
  rmdir "$TARGET"
fi

info "Cloning AMAL source repository"
git clone --filter=blob:none --no-checkout "$SOURCE_URL" "$TARGET"
git -C "$TARGET" checkout --detach "$SOURCE_SHA"

ACTUAL_SHA="$(git -C "$TARGET" rev-parse HEAD)"
[[ "$ACTUAL_SHA" == "$SOURCE_SHA" ]] || fail "Pinned SHA mismatch: expected $SOURCE_SHA, got $ACTUAL_SHA."
[[ -f "$TARGET/pnpm-lock.yaml" ]] || fail "Pinned source is missing pnpm-lock.yaml."
[[ -f "$TARGET/CONSTITUTION.md" ]] || fail "Pinned source is missing CONSTITUTION.md."

info "Pinned AMAL snapshot verified: $ACTUAL_SHA"
printf 'Source: %s\n' "$SOURCE_URL"
printf 'Target: %s\n' "$TARGET"
printf 'Node:   %s\n' "$(node --version)"

info "Activating pinned pnpm version through Corepack"
corepack prepare pnpm@9.15.0 --activate
PNPM_VERSION="$(corepack pnpm --version)"
[[ "$PNPM_VERSION" == "9.15.0" ]] || fail "Expected pnpm 9.15.0; found $PNPM_VERSION."

info "Installing exact lockfile dependencies"
(
  cd "$TARGET"
  corepack pnpm install --frozen-lockfile
)

if [[ "$RUN_CHECKS" == "1" ]]; then
  info "Running configured local checks (no deployment)"
  (
    cd "$TARGET"
    corepack pnpm typecheck
    corepack pnpm lint
    corepack pnpm validate:arch
    corepack pnpm test
    corepack pnpm build
  )
else
  info "MANARA_RUN_CHECKS=0; dependency installation completed and checks were skipped."
fi

cat <<SUMMARY

AMAL source checkout completed.
Pinned commit: $ACTUAL_SHA
Source folder: $TARGET

No Cloudflare deployment, production database operation, paid provisioning,
secret creation, DNS change, or production data access was performed.
A successful checkout is not proof that external production services are configured.
SUMMARY
