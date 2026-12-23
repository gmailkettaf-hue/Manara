import { ulid } from "ulid";
import type { AuthContext } from "@amal/auth";

const encoder = new TextEncoder();
const PASSWORD_ITERATIONS = 100_000;
const PASSWORD_ALGORITHM = "pbkdf2-sha256-peppered";
const PASSWORD_HASH_BITS = 256;
const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

async function pepperPassword(password: string, pepper: string): Promise<Uint8Array> {
  if (pepper.length < 32) throw new Error("AUTH_PEPPER must contain at least 32 characters");
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(password)));
}

export async function hashPassword(password: string, pepper: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prehashed = await pepperPassword(password, pepper);
  const material = await crypto.subtle.importKey("raw", toArrayBuffer(prehashed), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: toArrayBuffer(salt),
    iterations: PASSWORD_ITERATIONS,
    hash: "SHA-256",
  }, material, PASSWORD_HASH_BITS);
  return [PASSWORD_ALGORITHM, PASSWORD_ITERATIONS, encodeBase64Url(salt), encodeBase64Url(new Uint8Array(bits))].join("$");
}

export async function verifyPassword(password: string, encoded: string, pepper: string): Promise<boolean> {
  try {
    const [algorithm, iterationText, saltText, hashText, extra] = encoded.split("$");
    const iterations = Number(iterationText);
    if (!["pbkdf2-sha256", PASSWORD_ALGORITHM].includes(algorithm) || extra !== undefined ||
        !Number.isInteger(iterations) || iterations !== PASSWORD_ITERATIONS ||
        !saltText || !hashText) return false;

    const salt = decodeBase64Url(saltText);
    const expected = decodeBase64Url(hashText);
    if (salt.length !== 16 || expected.length !== 32) return false;

    const passwordMaterial = algorithm === PASSWORD_ALGORITHM
      ? await pepperPassword(password, pepper)
      : encoder.encode(password);
    const material = await crypto.subtle.importKey("raw", toArrayBuffer(passwordMaterial), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    }, material, PASSWORD_HASH_BITS);
    return constantTimeEqual(new Uint8Array(bits), expected);
  } catch {
    return false;
  }
}

export function createOpaqueToken(): string {
  return encodeBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashOpaqueToken(token: string): Promise<string> {
  return encodeBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(token))));
}

export interface AccessTokenResult {
  token: string;
  expiresIn: number;
}

export async function signAccessToken(
  userId: string,
  roles: string[],
  secret: string,
  now = Date.now(),
): Promise<AccessTokenResult> {
  const issuedAt = Math.floor(now / 1000);
  const header = encodeBase64Url(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = encodeBase64Url(encoder.encode(JSON.stringify({
    sub: userId,
    roles,
    iat: issuedAt,
    exp: issuedAt + ACCESS_TOKEN_TTL_SECONDS,
    jti: ulid(),
  })));
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {
    name: "HMAC",
    hash: "SHA-256",
  }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(signingInput));
  return {
    token: `${signingInput}.${encodeBase64Url(new Uint8Array(signature))}`,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  };
}

export async function verifyAccessToken(
  token: string,
  secret: string,
  now = Date.now(),
): Promise<AuthContext | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(encodedHeader))) as { alg?: string; typ?: string };
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;

    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {
      name: "HMAC",
      hash: "SHA-256",
    }, false, ["verify"]);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      toArrayBuffer(decodeBase64Url(encodedSignature)),
      encoder.encode(`${encodedHeader}.${encodedPayload}`),
    );
    if (!valid) return null;

    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(encodedPayload))) as {
      sub?: unknown;
      roles?: unknown;
      iat?: unknown;
      exp?: unknown;
      jti?: unknown;
    };
    const nowSeconds = Math.floor(now / 1000);
    if (typeof claims.sub !== "string" || !Array.isArray(claims.roles) ||
        !claims.roles.every(role => typeof role === "string") ||
        typeof claims.exp !== "number" || claims.exp <= nowSeconds ||
        typeof claims.iat !== "number" || claims.iat > nowSeconds + 60 ||
        typeof claims.jti !== "string") return null;

    return { userId: claims.sub, roles: claims.roles as string[] };
  } catch {
    return null;
  }
}

export function passwordNeedsRehash(encoded: string): boolean {
  const [algorithm, iterationText] = encoded.split("$");
  return algorithm !== PASSWORD_ALGORITHM || Number(iterationText) !== PASSWORD_ITERATIONS;
}
