import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import * as ts from "typescript";

const root = process.cwd();
const backend = join(root, "apps/backend/src");
const shared = join(root, "shared");
const modulesRoot = join(backend, "modules");
const ownership = JSON.parse(readFileSync(join(root, "scripts/table-ownership.json"), "utf8")) as Record<string, string>;
const failures: string[] = [];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

function posix(path: string): string {
  return path.split(sep).join("/");
}

const backendFiles = walk(backend);
const sourceFiles = [...backendFiles, ...walk(shared)];
for (const file of sourceFiles) {
  const source = readFileSync(file, "utf8");
  const rel = posix(relative(root, file));
  const backendRel = posix(relative(backend, file));
  const imports = [...source.matchAll(/(?:from\s*|import\s*\()\s*["']([^"']+)["']/g)].map(match => match[1]);

  if (file.startsWith(backend)) {
    for (const specifier of imports) {
      const moduleImport = specifier.match(/^(?:\.\.\/)+modules\/([^/]+)\/(.+)$/);
      if (moduleImport && moduleImport[2] !== "index" && !moduleImport[2].startsWith("index.")) {
        failures.push(`${backendRel}: cross-module import must use modules/${moduleImport[1]}/index.ts`);
      }
    }

    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    function checkRouteGuards(node: ts.Node): void {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
          ["get", "post", "put", "patch", "delete"].includes(node.expression.name.text)) {
        const middlewareText = node.arguments.slice(1, -1).map(argument => argument.getText(sourceFile)).join("\\n");
        const authIndex = middlewareText.indexOf("requireAuth(");
        const roleIndex = middlewareText.indexOf("requireRole(");
        const permissionIndex = middlewareText.indexOf("requirePermission(");
        const validationIndex = middlewareText.indexOf("validateInput(");
        const protectedRoute = authIndex >= 0 || roleIndex >= 0 || permissionIndex >= 0;

        if (protectedRoute) {
          if (authIndex < 0 || roleIndex < 0 || permissionIndex < 0 || validationIndex < 0) {
            failures.push(`${backendRel}: protected route must include all four guards`);
          } else if (!(authIndex < roleIndex && roleIndex < permissionIndex && permissionIndex < validationIndex)) {
            failures.push(`${backendRel}: protected route guards must follow requireAuth -> requireRole -> requirePermission -> validateInput`);
          }
        }
      }
      ts.forEachChild(node, checkRouteGuards);
    }
    checkRouteGuards(sourceFile);

    for (const [table, owner] of Object.entries(ownership)) {
      if (!backendRel.endsWith(".test.ts") && !backendRel.endsWith(".spec.ts") &&
          owner !== "shared" && !backendRel.startsWith(`modules/${owner}/`) &&
          new RegExp(`\\b(?:FROM|JOIN|INTO|UPDATE|TABLE)\\s+${table}\\b`, "i").test(source)) {
        failures.push(`${backendRel}: SQL access to ${table} owned by ${owner}`);
      }
    }

    if (!backendRel.endsWith(".test.ts") && /\bINSERT\s+(?:OR\s+\w+\s+)?INTO\s+_outbox\b/i.test(source)) {
      failures.push(`${backendRel}: use publishOutbox from @amal/events; direct _outbox inserts are forbidden`);
    }
    if (!backendRel.endsWith(".test.ts") && /\b(?:\w+\.)?batch\s*\(/.test(source) &&
        !backendRel.endsWith("maintenance.ts") &&
        !/modules\/[^/]+\/(?:repositories|services)\//.test(backendRel)) {
      failures.push(`${backendRel}: db.batch is restricted to execution/repository layers`);
    }
  } else if (!rel.endsWith("shared/events/src/index.ts") &&
      /\bINSERT\s+(?:OR\s+\w+\s+)?INTO\s+_outbox\b/i.test(source)) {
    failures.push(`${rel}: direct _outbox inserts are forbidden outside shared/events`);
  }
}

if (existsSync(modulesRoot)) {
  for (const entry of readdirSync(modulesRoot, { withFileTypes: true }).filter(item => item.isDirectory())) {
    const modulePath = join(modulesRoot, entry.name);
    if (!existsSync(join(modulePath, "module.md"))) {
      failures.push(`apps/backend/src/modules/${entry.name}: missing module.md`);
    }
    if (!existsSync(join(modulePath, "index.ts"))) {
      failures.push(`apps/backend/src/modules/${entry.name}: missing public index.ts`);
    }
  }
}

if (failures.length) {
  console.error("Architecture validation failed:\n" + failures.map(x => `- ${x}`).join("\n"));
  process.exit(1);
}
console.log("Architecture validation passed.");
