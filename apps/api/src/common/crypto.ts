import bcrypt from "bcryptjs";

const ROUNDS = 10;

/** Hash a password or PIN with bcrypt (spec §2 auth). */
export function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

/** Constant-time compare of a plaintext secret against a bcrypt hash. */
export function verifySecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
