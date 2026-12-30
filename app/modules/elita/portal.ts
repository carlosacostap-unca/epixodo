import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";

const derive = promisify(scrypt);
const token = () => randomBytes(32).toString("base64url");
const validToken = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
const id = z.string().regex(/^[a-zA-Z0-9]{15}$/);
export const dniSchema = z.string().max(16).transform(v => v.replace(/[.\s]/g, "")).pipe(z.string().regex(/^\d{7,8}$/));
export const accessCommand = z.strictObject({ action: z.literal("access"), id, revision: z.uuid(), dni: dniSchema.nullable() });
export const loginSchema = z.strictObject({ id, token: validToken, dni: dniSchema });
export const portalSchema = z.strictObject({ token: validToken, salt: validToken, digest: validToken, signingKey: validToken });
export type Access = z.infer<typeof portalSchema>;
export const sessionLifetime = 8 * 60 * 60;
export const cookieName = "epixodo_elita";

async function hashDni(dni: string, salt: string) {
  return (await derive(dni, salt, 32) as Buffer).toString("base64url");
}

export async function newAccess(dni: string): Promise<Access> {
  const salt = token();
  return { token: token(), salt, digest: await hashDni(dni, salt), signingKey: token() };
}

function same(a: string, b: string) {
  const first = Buffer.from(a), second = Buffer.from(b);
  return first.length === second.length && timingSafeEqual(first, second);
}

function sign(payload: string, access: Access) {
  return createHmac("sha256", access.signingKey).update(payload).digest("base64url");
}

export function checkSession(session: string, person: string, access: Access, now = Date.now()) {
  const [key, expires, signature, extra] = session.split(".");
  return key === person && !extra && Number(expires) > now && !!signature &&
    same(signature, sign(key + "." + expires, access));
}

// Limit guesses per valid private link, including simultaneous requests.
const attempts = new Map<string, { until: number; count: number }>();
export async function openSession(input: z.infer<typeof loginSchema>, access: Access, now = Date.now()) {
  if (!same(input.token, access.token)) return null;
  for (const [key, limit] of attempts) if (limit.until <= now) attempts.delete(key);
  const limit = attempts.get(access.salt) ?? { until: now + 15 * 60000, count: 0 };
  if (limit.count >= 5) return null;
  limit.count++;
  attempts.set(access.salt, limit);
  if (!same(await hashDni(input.dni, access.salt), access.digest)) return null;
  attempts.delete(access.salt);
  const payload = input.id + "." + (now + sessionLifetime * 1000);
  return payload + "." + sign(payload, access);
}
