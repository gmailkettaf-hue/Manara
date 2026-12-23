import type { AuthContext } from "@amal/auth";

export interface Env {
  DB: D1Database;
  APP_ENV: "dev" | "test" | "staging" | "production";
  JWT_SECRET: string;
  AUTH_PEPPER: string;
  CORS_ALLOWED_ORIGINS?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    auth: AuthContext;
    validatedInput: unknown;
  };
};
