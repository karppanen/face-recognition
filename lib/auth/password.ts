import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const PREFIX = "scrypt";
const KEY_LEN = 64;

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEY_LEN).toString("hex");
  return `${PREFIX}:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored?: string | null) {
  if (!stored) return false;
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== PREFIX) return false;
  const [, salt, hashed] = parts;
  const derived = scryptSync(password, salt, KEY_LEN).toString("hex");

  const bufStored = Buffer.from(hashed, "hex");
  const bufDerived = Buffer.from(derived, "hex");
  if (bufStored.length !== bufDerived.length) return false;

  return timingSafeEqual(bufStored, bufDerived);
}
