import { ServiceUnavailableError } from "@amal/errors";
import type { Env } from "../../../types";

export const DEVELOPMENT_OTP_CODE = "000000";
export const OTP_TTL_MS = 10 * 60 * 1000;

export interface OtpSender {
  readonly available: boolean;
  send(phone: string, code: string): Promise<string | undefined>;
}

class DevelopmentOtpSender implements OtpSender {
  readonly available = true;

  async send(_phone: string, code: string): Promise<string> {
    return code;
  }
}

class UnconfiguredOtpSender implements OtpSender {
  readonly available = false;

  async send(_phone: string, _code: string): Promise<undefined> {
    throw new ServiceUnavailableError("A production OTP provider must be configured before release");
  }
}

export function createOtpSender(env: Pick<Env, "APP_ENV">): OtpSender {
  return env.APP_ENV === "dev" || env.APP_ENV === "test"
    ? new DevelopmentOtpSender()
    : new UnconfiguredOtpSender();
}
