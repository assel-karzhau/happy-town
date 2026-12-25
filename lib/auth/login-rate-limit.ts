import { createHmac } from "node:crypto";
import { prisma } from "../db/prisma";

export const WINDOW_MS = 10 * 60 * 1000;
/** Failures allowed per account from one address, so that others cannot lock the owner out. */
export const MAX_ACCOUNT_FAILURES = 5;
/** Failures allowed from one address across all accounts (a school may share one address). */
export const MAX_ADDRESS_FAILURES = 30;

function keyFor(...parts: string[]) {
  const secret = process.env.AUTH_SECRET ?? "happy-town-development-rate-limit";
  return createHmac("sha256", secret).update(parts.join("\n")).digest("hex");
}

export function clientAddress(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function count(key: string) {
  const now = new Date(), resetAt = new Date(now.getTime() + WINDOW_MS);
  // A single statement, so that parallel requests cannot all read the old value.
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "login_throttles" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "login_throttles"."resetAt" <= ${now} THEN 1 ELSE "login_throttles"."count" + 1 END,
      "resetAt" = CASE WHEN "login_throttles"."resetAt" <= ${now} THEN ${resetAt} ELSE "login_throttles"."resetAt" END
    RETURNING "count"`;
  return rows[0].count;
}

/** Counts the attempt before the password is checked. */
export async function registerLoginAttempt(iin: string, address: string) {
  const account = await count(keyFor("account", iin, address));
  if (account > MAX_ACCOUNT_FAILURES) return false;
  return (await count(keyFor("address", address))) <= MAX_ADDRESS_FAILURES;
}

export async function registerLoginSuccess(iin: string, address: string) {
  await prisma.loginThrottle.deleteMany({ where: { key: keyFor("account", iin, address) } });
  await prisma.loginThrottle.updateMany({ where: { key: keyFor("address", address), count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}
