#!/usr/bin/env node
import { Buffer } from "node:buffer";
import process from "node:process";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import {
  createReadStream,
  createWriteStream,
} from "node:fs";
import {
  chmod,
  link,
  mkdtemp,
  open,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MAGIC = Buffer.from("AMALD1B1", "ascii");
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const HEADER_LENGTH = MAGIC.length + IV_LENGTH + TAG_LENGTH;
const ALGORITHM = "aes-256-gcm";

function getKey() {
  const value = process.env.AMAL_BACKUP_ENCRYPTION_KEY ?? "";
  if (!/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error(
      "AMAL_BACKUP_ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 bytes).",
    );
  }
  return Buffer.from(value, "hex");
}

async function encrypt(inputPath, outputPath) {
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const temporaryCiphertext = `${outputPath}.cipher-${process.pid}.tmp`;
  const temporaryEncrypted = `${outputPath}.encrypted-${process.pid}.tmp`;

  try {
    await pipeline(
      createReadStream(inputPath),
      cipher,
      createWriteStream(temporaryCiphertext, { flags: "wx", mode: 0o600 }),
    );

    const tag = cipher.getAuthTag();
    const source = Readable.from(
      (async function* () {
        yield MAGIC;
        yield iv;
        yield tag;
        for await (const chunk of createReadStream(temporaryCiphertext)) {
          yield chunk;
        }
      })(),
    );
    await pipeline(
      source,
      createWriteStream(temporaryEncrypted, { flags: "wx", mode: 0o600 }),
    );
    await chmod(temporaryEncrypted, 0o600);
    await link(temporaryEncrypted, outputPath);
  } finally {
    await rm(temporaryCiphertext, { force: true });
    await rm(temporaryEncrypted, { force: true });
  }
}

async function decrypt(inputPath, outputPath) {
  const key = getKey();
  const handle = await open(inputPath, "r");
  const header = Buffer.alloc(HEADER_LENGTH);
  try {
    const { bytesRead } = await handle.read(header, 0, HEADER_LENGTH, 0);
    if (bytesRead !== HEADER_LENGTH || !header.subarray(0, MAGIC.length).equals(MAGIC)) {
      throw new Error("Invalid AMAL encrypted backup header.");
    }
  } finally {
    await handle.close();
  }

  const ivStart = MAGIC.length;
  const tagStart = ivStart + IV_LENGTH;
  const iv = header.subarray(ivStart, tagStart);
  const tag = header.subarray(tagStart, HEADER_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const temporaryPlaintext = `${outputPath}.decrypt-${process.pid}.tmp`;
  try {
    await pipeline(
      createReadStream(inputPath, { start: HEADER_LENGTH }),
      decipher,
      createWriteStream(temporaryPlaintext, { flags: "wx", mode: 0o600 }),
    );
    await chmod(temporaryPlaintext, 0o600);
    await link(temporaryPlaintext, outputPath);
    await rm(temporaryPlaintext, { force: true });
  } catch (error) {
    await rm(temporaryPlaintext, { force: true });
    throw new Error("Backup authentication/decryption failed; no plaintext output was kept.", {
      cause: error,
    });
  }
}

async function selfTest() {
  const previousKey = process.env.AMAL_BACKUP_ENCRYPTION_KEY;
  process.env.AMAL_BACKUP_ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const directory = await mkdtemp(join(tmpdir(), "amal-d1-crypto-test-"));
  const input = join(directory, "sample.sql");
  const encrypted = join(directory, "sample.sql.amal.enc");
  const decrypted = join(directory, "restored.sql");
  const tampered = join(directory, "tampered.sql.amal.enc");
  const tamperedOutput = join(directory, "tampered-restored.sql");
  const sample = Buffer.from(
    "PRAGMA foreign_keys=ON;\nCREATE TABLE backup_test(id INTEGER PRIMARY KEY);\n",
    "utf8",
  );

  try {
    await writeFile(input, sample, { mode: 0o600 });
    await encrypt(input, encrypted);
    await decrypt(encrypted, decrypted);
    const actual = await readFile(decrypted);
    if (actual.length !== sample.length || !timingSafeEqual(actual, sample)) {
      throw new Error("Backup encryption self-test failed: plaintext mismatch.");
    }

    const corrupted = await readFile(encrypted);
    corrupted[corrupted.length - 1] ^= 0x01;
    await writeFile(tampered, corrupted, { mode: 0o600 });
    let tamperRejected = false;
    try {
      await decrypt(tampered, tamperedOutput);
    } catch {
      tamperRejected = true;
    }
    if (!tamperRejected) {
      throw new Error("Backup encryption self-test failed: tampered ciphertext was accepted.");
    }
    process.stdout.write("AMAL D1 backup encryption self-test passed.\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
    if (previousKey === undefined) {
      delete process.env.AMAL_BACKUP_ENCRYPTION_KEY;
    } else {
      process.env.AMAL_BACKUP_ENCRYPTION_KEY = previousKey;
    }
  }
}

const [command, inputPath, outputPath] = process.argv.slice(2);
try {
  if (command === "self-test") {
    await selfTest();
  } else if (command === "encrypt" && inputPath && outputPath) {
    await encrypt(inputPath, outputPath);
  } else if (command === "decrypt" && inputPath && outputPath) {
    await decrypt(inputPath, outputPath);
  } else {
    throw new Error(
      "Usage: node scripts/d1-backup-crypto.mjs self-test | encrypt <input> <output> | decrypt <input> <output>",
    );
  }
} catch (error) {
  process.stderr.write(`AMAL D1 backup crypto error: ${error.message}\n`);
  process.exitCode = 1;
}
