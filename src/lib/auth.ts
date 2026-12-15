import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { canViewAllLeads } from "./constants";
import {
  isProductAdminRole,
  isSellerRole,
  isSuperAdminRole,
  localDayKey,
} from "./customerchi";

export const SESSION_COOKIE = "pipeline_user_id";

/**
 * Secure cookies only work over HTTPS. Vercel is HTTPS; Contabo/IP HTTP
 * deployments must set COOKIE_SECURE=false (or APP_URL=http://...).
 */
export function sessionCookieSecure(): boolean {
  const flag = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (flag === "0" || flag === "false" || flag === "off") return false;
  if (flag === "1" || flag === "true" || flag === "on") return true;
  const appUrl =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "";
  if (/^https:\/\//i.test(appUrl)) return true;
  if (/^http:\/\//i.test(appUrl)) return false;
  // Vercel always serves HTTPS
  if (process.env.VERCEL === "1") return true;
  return false;
}

export function sessionCookieOptions(maxAgeSeconds = 60 * 60 * 24 * 7) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
    secure: sessionCookieSecure(),
  };
}

export function isMongoObjectId(value: string) {
  return /^[a-fA-F0-9]{24}$/.test(value);
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  teamId: string | null;
  teamName: string | null;
  emailVerified: boolean;
  kyuStatus: string;
  lastCheckInAt: string | null;
  country: string | null;
};

export function isManagerRole(role: string) {
  return (
    role === "SuperAdmin" ||
    role === "SalesManager" ||
    role === "ProductAdmin"
  );
}

export async function hashPassword(password: string) {
  return hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return compare(password, passwordHash);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const userId = jar.get(SESSION_COOKIE)?.value;
  if (!userId || !isMongoObjectId(userId)) return null;

  try {
    const user = await prisma.user.findFirst({
      where: { id: userId, isActive: true },
      include: { team: true },
    });
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      teamId: user.teamId,
      teamName: user.team?.name ?? null,
      emailVerified: user.emailVerified ?? false,
      kyuStatus: user.kyuStatus ?? "not_started",
      lastCheckInAt: user.lastCheckInAt?.toISOString() ?? null,
      country: user.country ?? null,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireManager(): Promise<SessionUser> {
  const user = await requireUser();
  if (!isManagerRole(user.role)) redirect("/today");
  return user;
}

/** Super admin only — product admins are sent to their own overview. */
export async function requireSuperAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (isSuperAdminRole(user.role)) return user;
  if (isManagerRole(user.role)) redirect("/admin/overview");
  redirect("/today");
}

/** Product admin screens — super admin uses /super instead. */
export async function requireProductAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (isSuperAdminRole(user.role)) redirect("/super");
  if (!isManagerRole(user.role)) redirect("/today");
  return user;
}

export async function requireSeller(): Promise<SessionUser> {
  const user = await requireUser();
  if (
    !isSellerRole(user.role) &&
    !isProductAdminRole(user.role) &&
    !isSuperAdminRole(user.role)
  ) {
    redirect("/login");
  }
  return user;
}

/** Gate: at least one product certified before workspace (training otherwise). */
export async function requireCertifiedSeller(): Promise<SessionUser> {
  const user = await requireSeller();
  if (isSuperAdminRole(user.role) || isProductAdminRole(user.role)) {
    return user;
  }
  const cert = await prisma.sellerCertification.findFirst({
    where: { userId: user.id, status: "certified" },
  });
  if (!cert) redirect("/training");
  return user;
}

/** Gate: sellers must check in today before workspace pages. */
export async function requireCheckedIn(): Promise<SessionUser> {
  const user = await requireCertifiedSeller();
  if (isSuperAdminRole(user.role) || isProductAdminRole(user.role)) {
    return user;
  }
  const day = localDayKey();
  const row = await prisma.checkIn.findUnique({
    where: { userId_day: { userId: user.id, day } },
  });
  if (!row) redirect("/check-in");
  return user;
}

export function scopeOwnerId(user: SessionUser): string | undefined {
  if (canViewAllLeads(user.role) || isSuperAdminRole(user.role)) return undefined;
  if (isProductAdminRole(user.role)) return undefined; // filtered by product assignment in queries
  return user.id;
}

export async function setSessionCookie(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, userId, sessionCookieOptions(60 * 60 * 24 * 30));
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
