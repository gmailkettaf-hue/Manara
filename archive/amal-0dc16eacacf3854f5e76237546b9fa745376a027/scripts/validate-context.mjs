#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import { stderr, stdout, exit } from "node:process";

const required = [
  ["CONSTITUTION.md", ["الإصدار", "نطاق المنتج النهائي"]],
  ["docs/operations/AI_WORK_PROTOCOL.md", ["Source-of-truth hierarchy", "Evidence labels", "Task completion protocol", "Definition of done"]],
  ["docs/operations/PROJECT_STATE.md", ["Identity and invariants", "Current blockers", "Workstream order", "State update rule"]],
  ["docs/operations/DECISION_LOG.md", ["Approved product decisions", "Change-control rules"]],
  ["docs/operations/SESSION_HANDOFF.md", ["Current handoff", "Goal:", "Tests:", "Next single action:"]],
  ["docs/operations/START_HERE.md", ["Mandatory start sequence", "Hard stop conditions", "End-of-session"]],
  ["docs/architecture/safe-repair-blueprint.md", ["Safety invariants", "Stop / rollback triggers"]]
];

const failures = [];
for (const [file, markers] of required) {
  if (!existsSync(file)) {
    failures.push(`Missing required context file: ${file}`);
    continue;
  }
  const content = readFileSync(file, "utf8");
  for (const marker of markers) {
    if (!content.includes(marker)) failures.push(`${file}: missing required marker "${marker}"`);
  }
  if (content.includes("TODO: FILL") || content.includes("TBD: REQUIRED")) {
    failures.push(`${file}: unresolved required placeholder found`);
  }
}
if (failures.length) {
  stderr.write("AMAL context validation failed:\\n");
  for (const failure of failures) stderr.write(` - ${failure}\\n`);
  exit(1);
}
stdout.write(`AMAL context validation passed: ${required.length} canonical files and required sections verified.\\n`);
