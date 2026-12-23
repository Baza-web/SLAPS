import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// A completely separate, lower-trust session system from src/lib/auth.ts.
// Deliberately not sharing a cookie, a payload shape, or a session helper
// with staff login: a member's own account must never be mistaken for a
// staff session by any of the app's existing requireSession() routes, and
// keeping it structurally separate is what guarantees that, rather than a
// role check someone could forget to add to a new staff route later.
const COOKIE_NAME = "slaps_member_session";
const SESSION_DAYS = 14;

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is not set");
  }
  return new TextEncoder().encode(secret);
}

export type MemberSessionPayload = {
  memberId: string;
  organizationId: string;
  name: string;
};

export async function createMemberSession(payload: MemberSessionPayload) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function getMemberSession(): Promise<MemberSessionPayload | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey());
    return payload as unknown as MemberSessionPayload;
  } catch {
    return null;
  }
}

export async function clearMemberSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function requireMemberSession(): Promise<MemberSessionPayload> {
  const session = await getMemberSession();
  if (!session) redirect("/member-login");
  return session;
}
