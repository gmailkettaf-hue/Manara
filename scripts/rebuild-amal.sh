#!/usr/bin/env bash
set -Eeuo pipefail
ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
MANIFEST="${ROOT_DIR}/amal-rebuild.json"
SOURCE_SHA="$(node -e 'const m=require(process.argv[1]); process.stdout.write(m.source.commit)' "$MANIFEST")"
SOURCE_DIR="${ROOT_DIR}/archive/amal-${SOURCE_SHA}"
TARGET="${1:-${ROOT_DIR}/amal-source}"
RUN_CHECKS="${MANARA_RUN_CHECKS:-1}"
SKIP_INSTALL="${MANARA_SKIP_INSTALL:-0}"
fail(){ printf 'ERROR: %s\n' "$*" >&2; exit 1; }
info(){ printf '\n==> %s\n' "$*"; }
[[ -f "$MANIFEST" && -d "$SOURCE_DIR" ]] || fail "Manifest or local source archive is missing."
[[ "$SOURCE_SHA" == "0dc16eacacf3854f5e76237546b9fa745376a027" ]] || fail "Unexpected pinned source commit."
command -v node >/dev/null 2>&1 || fail "Node.js 22 is required."
if [[ "$SKIP_INSTALL" != "1" ]]; then command -v corepack >/dev/null 2>&1 || fail "Corepack is required."; fi
[[ "$SKIP_INSTALL" != "1" || "$RUN_CHECKS" == "0" ]] || fail "MANARA_SKIP_INSTALL=1 requires MANARA_RUN_CHECKS=0."
[[ "$(node -p 'process.versions.node.split(".")[0]')" == "22" ]] || fail "Expected Node.js 22."
info "Verifying archived source and generating SHA-256 manifest"
node "$ROOT_DIR/scripts/verify-archive.mjs" --write
[[ ! -L "$TARGET" ]] || fail "Target cannot be a symbolic link."
if [[ -e "$TARGET" ]]; then
  [[ -d "$TARGET" ]] || fail "Target exists and is not a directory."
  [[ -z "$(find "$TARGET" -mindepth 1 -maxdepth 1 -print -quit)" ]] || fail "Target exists and is not empty; refusing overwrite."
  rmdir "$TARGET"
fi
mkdir -p "$TARGET"
info "Restoring AMAL from Manara's local payload"
cp -a "$SOURCE_DIR/." "$TARGET/"
[[ -f "$TARGET/pnpm-lock.yaml" && -f "$TARGET/CONSTITUTION.md" && -f "$TARGET/package.json" ]] || fail "Restored source is incomplete."
if [[ "$SKIP_INSTALL" == "1" ]]; then
  info "MANARA_SKIP_INSTALL=1; local source restoration verified, dependency installation skipped."
else
  info "Activating pinned pnpm 9.15.0"
  corepack prepare pnpm@9.15.0 --activate
  PNPM_SHIM_DIR="$(mktemp -d)"
  trap 'rm -rf "$PNPM_SHIM_DIR"' EXIT
  cat > "$PNPM_SHIM_DIR/pnpm" <<'PNPM_SHIM'
#!/usr/bin/env bash
exec corepack pnpm "$@"
PNPM_SHIM
  chmod +x "$PNPM_SHIM_DIR/pnpm"
  export PATH="$PNPM_SHIM_DIR:$PATH"
  [[ "$(pnpm --version)" == "9.15.0" ]] || fail "Expected pnpm 9.15.0 on PATH."
  info "Installing frozen dependencies"
  (cd "$TARGET" && pnpm install --frozen-lockfile)
fi
if [[ "$RUN_CHECKS" == "1" ]]; then
  info "Running local checks only; no deployment"
  (cd "$TARGET" && pnpm typecheck && pnpm lint && pnpm validate:arch && pnpm test && pnpm build)
else
  info "MANARA_RUN_CHECKS=0; checks skipped by explicit setting."
fi
printf '\nAMAL restored from local Manara archive. Original AMAL repository not contacted.\n'
printf 'External accounts, secrets, live data, and production infrastructure are not restored.\n'
