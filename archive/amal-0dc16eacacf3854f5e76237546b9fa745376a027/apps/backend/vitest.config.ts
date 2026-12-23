import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineWorkersConfig, readD1Migrations } from "@cloudflare/vitest-pool-workers/config";

const root = path.dirname(fileURLToPath(import.meta.url));
const migrations = await readD1Migrations(path.join(root, "migrations"));

export default defineWorkersConfig({
  test: {
    include: ["src/**/*.test.ts"],
    setupFiles: ["./test/apply-migrations.ts"],
    poolOptions: {
      workers: {
        wrangler: { configPath: "./wrangler.toml" },
        miniflare: {
          bindings: { TEST_MIGRATIONS: migrations, APP_ENV: "test", JWT_SECRET: "workers-vitest-test-secret-32-characters-minimum" },
        },
      },
    },
    coverage: {
      provider: "istanbul",
      include: [
        "src/**/*.ts",
        "../../shared/schemas/src/**/*.ts",
        "../../shared/errors/src/**/*.ts",
        "../../shared/logging/src/**/*.ts",
      ],
      thresholds: {
        "../../shared/schemas/src/**/*.ts": 100,
        "../../shared/errors/src/**/*.ts": 90,
        "../../shared/logging/src/**/*.ts": 90,
        "src/modules/**/*.service.ts": { lines: 80 },
        "src/modules/**/*.routes.ts": { lines: 70 },
      },
    },
  },
});
