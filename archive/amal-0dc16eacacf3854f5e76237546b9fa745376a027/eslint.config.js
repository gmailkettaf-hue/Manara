import js from "@eslint/js";
import tseslint from "typescript-eslint";
import amal from "./scripts/eslint-rules/index.js";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/coverage/**", "**/.wrangler/**", "**/node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["tests/load/**/*.js"],
    languageOptions: {
      globals: { __ENV: "readonly", __VU: "readonly", __ITER: "readonly" }
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", {
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_",
        "caughtErrorsIgnorePattern": "^_"
      }],
      "no-redeclare": "off"
    }
  },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { amal },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" }],
      "amal/no-direct-outbox-insert": "error",
      "amal/no-db-batch-outside-execution": "error"
    }
  }
);
