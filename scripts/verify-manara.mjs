import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);
const fail = (message) => { console.error(`FAIL: ${message}`); process.exitCode = 1; };
const pass = (message) => console.log(`OK: ${message}`);

let manifest;
try {
  manifest = JSON.parse(readFileSync(resolve(root, "amal-rebuild.json"), "utf8"));
  pass("amal-rebuild.json parses as JSON");
} catch (error) {
  fail(`cannot parse amal-rebuild.json: ${error.message}`);
  process.exit(1);
}

const sha = manifest?.source?.commit;
if (!/^[0-9a-f]{40}$/.test(sha ?? "")) fail("source.commit must be a full 40-character Git SHA");
else pass(`pinned source SHA is well-formed: ${sha}`);

if (manifest?.source?.repository !== "https://github.com/gmailkettaf-hue/Amel.git")
  fail("source.repository does not point to the canonical AMAL repository");
else pass("canonical AMAL repository is pinned");

const required = [
  "README.md",
  "MANARA_CONSTITUTION.md",
  "AI/START_HERE.md",
  "AI/PROJECT-MAP.md",
  "AI/RECONSTRUCTION-PROTOCOL.md",
  "scripts/verify-archive.mjs",
  "archive/metadata/SOURCE-TREE.json",
  "archive/metadata/EXCLUSIONS.json",
  "docs/ARCHITECTURE.md",
  "docs/KNOWN-GAPS.md",
  "docs/RECONSTRUCTION.md",
  "scripts/rebuild-amal.sh",
  "source/CONSTITUTION.md",
  "source/docs/operations/PROJECT_STATE.md",
  "source/docs/operations/AI_WORK_PROTOCOL.md",
  "source/docs/operations/DECISION_LOG.md",
  "source/docs/decisions/ADR-007-independent-frontend-applications.md",
  "source/docs/decisions/ADR-009-pwa-silent-updates.md"
];
for (const path of required) {
  if (existsSync(resolve(root, path))) pass(`required artifact exists: ${path}`);
  else fail(`required artifact missing: ${path}`);
}

const mirrored = manifest?.source?.mirroredDocuments;
if (!Array.isArray(mirrored) || mirrored.length < 18) {
  fail("source.mirroredDocuments must index all mirrored authoritative documents");
} else {
  for (const path of mirrored) {
    if (existsSync(resolve(root, path))) pass(`mirrored source exists: ${path}`);
    else fail(`mirrored source missing: ${path}`);
  }
}

const constitution = readFileSync(resolve(root, "source/CONSTITUTION.md"), "utf8");
if (!constitution.includes(manifest.source.constitutionVersion))
  fail("mirrored Constitution does not contain the pinned version");
else pass(`mirrored Constitution includes version ${manifest.source.constitutionVersion}`);

if (manifest.reconstruction?.deploymentAllowed !== false)
  fail("reconstruction script must remain local-only; deploymentAllowed must be false");
else pass("reconstruction manifest prohibits deployment");

if (manifest.source?.archive?.includedBlobCount !== 270) fail("source archive must record 269 included blobs");
else pass("source archive includes all 270 source paths with one sanitized load-test script");

if (manifest.reconstruction?.sourceMode !== "LOCAL_ARCHIVE_ONLY") fail("reconstruction must use the local archive only");
else pass("reconstruction is configured for local archive only");

if (manifest.reconstruction?.secretsIncluded !== false)
  fail("secretsIncluded must be false");
else pass("manifest confirms no secrets are included");

if (process.exitCode) process.exit(process.exitCode);
console.log("\nManara consistency checks passed.");
