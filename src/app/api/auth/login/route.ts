import { NextResponse } from "next/server";
import { ApiError, readJson, withApi } from "@/lib/api";
import { logActivity } from "@/lib/audit";
import { db } from "@/lib/db";
import { burnVerifyTime, verifyPassword } from "@/lib/password";
import { assertSameOrigin, clientIp } from "@/lib/security";
import { createSession } from "@/lib/session";
import { loginSchema } from "@/lib/validation";

// Accounts are never locked, so nobody can lock out a coworker. Instead, one computer
// that keeps guessing the same email has to wait. Kept in memory: a restart clears it.
const MAX_FAILED_ATTEMPTS = 10;
const WAIT_MS = 5 * 60 * 1000;
const attempts = new Map<string, { count: number; until: number }>();

export const POST = withApi(async (req) => {
  assertSameOrigin(req);
  const { email, password } = loginSchema.parse(await readJson(req));
  const ip = clientIp(req);
  const now = new Date();

  const user = await db.user.findUnique({ where: { email } });

  const key = `${ip ?? "unknown"}|${email.toLowerCase()}`;
  for (const [k, v] of attempts) if (v.until <= now.getTime()) attempts.delete(k);
  const entry = attempts.get(key);
  if (entry && entry.count >= MAX_FAILED_ATTEMPTS) {
    throw new ApiError(429, "Too many wrong passwords from this computer. Please try again in 5 minutes.");
  }
  // Counted before the password is checked, so many requests at once cannot slip past the limit.
  attempts.set(key, { count: (entry?.count ?? 0) + 1, until: now.getTime() + WAIT_MS });

  let valid = false;
  if (user) {
    valid = await verifyPassword(user.passwordHash, password);
  } else {
    await burnVerifyTime(password);
  }

  if (!user || !valid) {
    if (user) await logActivity({ actorId: user.id, action: "auth.login_failed", ipAddress: ip });
    throw new ApiError(401, "Invalid email or password.");
  }

  attempts.delete(key);

  // Checked only after the password is correct, so this message can't be used to discover accounts.
  if (!user.isActive) {
    await logActivity({ actorId: user.id, action: "auth.login_inactive", ipAddress: ip });
    throw new ApiError(403, "This account is deactivated. Please contact an administrator.");
  }

  await db.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
  });
  await createSession(user.id, { userAgent: req.headers.get("user-agent"), ipAddress: ip });
  db.session.deleteMany({ where: { expiresAt: { lt: now } } }).catch(() => {});
  await logActivity({ actorId: user.id, action: "auth.login", ipAddress: ip });

  return NextResponse.json({ ok: true, mustChangePassword: user.mustChangePassword });
});
