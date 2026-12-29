import crypto from "crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import {
  ROLE_HOME_PATHS,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { PublicUser, UserRole } from "@/types/hostelloop";

interface SessionPayload {
  userId: string;
  iat: number;
  exp: number;
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) {
    return configured;
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceRoleKey) {
    return crypto
      .createHash("sha256")
      .update(`hostelloop-session:${serviceRoleKey}`)
      .digest("hex");
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production.");
  }

  return "hostelloop-local-dev-session-secret";
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(userId: string): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) {
    return null;
  }

  let expectedSignature: string;
  try {
    expectedSignature = signPayload(encodedPayload);
  } catch {
    return null;
  }

  const providedBuf = Buffer.from(providedSignature, "utf8");
  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (
      typeof parsed.userId !== "string" ||
      !parsed.userId ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSeconds) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

/**
 * Resolves the signed-in user by verifying the HTTP-only session cookie
 * and fetching the authoritative user record & role from the `users` table.
 */
export async function getSessionUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  await io();
  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("users")
    .select("id, email, full_name, role, block, floor, room_number, department, is_active")
    .eq("id", payload.userId)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    email: data.email,
    full_name: data.full_name,
    role: data.role as UserRole,
    block: data.block,
    floor: data.floor,
    room_number: data.room_number,
    department: data.department,
  };
}

/**
 * API route guard returning either `{ user }` or a 401/403 NextResponse.
 */
export async function requireApiUser(
  allowedRoles?: readonly UserRole[]
): Promise<{ user: PublicUser; error?: never } | { user?: never; error: NextResponse }> {
  try {
    const user = await getSessionUser();
    if (!user) {
      return {
        error: NextResponse.json(
          { error: "Authentication required. Please sign in." },
          { status: 401 }
        ),
      };
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return {
        error: NextResponse.json(
          { error: "You do not have permission to perform this action." },
          { status: 403 }
        ),
      };
    }

    return { user };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Authentication lookup failed.";
    return {
      error: NextResponse.json({ error: message }, { status: 500 }),
    };
  }
}

/**
 * Server Component page guard redirecting unauthenticated users to /login
 * and wrong-role users to their own portal.
 */
export async function requirePageUser(allowedRoles?: readonly UserRole[]): Promise<PublicUser> {
  let user: PublicUser | null = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }

  if (!user) {
    redirect("/login");
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect(ROLE_HOME_PATHS[user.role]);
  }

  return user;
}
