import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";
import { DEMO_ACCOUNTS, ROLE_HOME_PATHS } from "@/lib/constants";
import { verifyPassword } from "@/lib/password";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { PublicUser, UserRole } from "@/types/hostelloop";

const ALLOWED_DEMO_EMAILS = new Set(
  DEMO_ACCOUNTS.map((account) => account.email.toLowerCase())
);

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

const demoLoginSchema = z.object({
  demo: z.literal(true),
  email: z.string().trim().email("Please enter a valid email address."),
});

const passwordLoginSchema = z.object({
  demo: z.literal(false).optional(),
  email: z.string().trim().email(INVALID_CREDENTIALS_MESSAGE),
  password: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "Invalid login payload." },
        { status: 400 }
      );
    }

    const isDemoRequest = (rawBody as { demo?: unknown }).demo === true;
    const supabase = getSupabaseAdmin();

    // ------------------------------------------------------------------
    // Demo mode: ONLY exact 5 seeded @hostelloop.demo accounts allowed
    // ------------------------------------------------------------------
    if (isDemoRequest) {
      if (process.env.DISABLE_DEMO_LOGIN === "true") {
        return NextResponse.json(
          { error: "Demo login is disabled in this environment." },
          { status: 403 }
        );
      }

      const parsed = demoLoginSchema.safeParse(rawBody);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid demo login request." },
          { status: 400 }
        );
      }

      const email = parsed.data.email.toLowerCase();
      if (!ALLOWED_DEMO_EMAILS.has(email)) {
        return NextResponse.json(
          { error: "Demo login is only permitted for the 5 seeded demo accounts." },
          { status: 403 }
        );
      }

      const { data, error } = await supabase
        .from("users")
        .select("id, email, full_name, role, block, floor, room_number, department, is_active")
        .eq("email", email)
        .eq("is_active", true)
        .maybeSingle();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      if (!data) {
        return NextResponse.json(
          { error: "Seeded demo account not found in database." },
          { status: 401 }
        );
      }

      await setSessionCookie(data.id);

      const user: PublicUser = {
        id: data.id,
        email: data.email,
        full_name: data.full_name,
        role: data.role as UserRole,
        block: data.block,
        floor: data.floor,
        room_number: data.room_number,
        department: data.department,
      };

      return NextResponse.json({
        user,
        redirectTo: ROLE_HOME_PATHS[user.role],
      });
    }

    // ------------------------------------------------------------------
    // Standard mode: Email + Password verified via scrypt + timingSafeEqual
    // ------------------------------------------------------------------
    const parsed = passwordLoginSchema.safeParse(rawBody);
    if (!parsed.success || !parsed.data.password) {
      return NextResponse.json(
        { error: INVALID_CREDENTIALS_MESSAGE },
        { status: 401 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { data, error } = await supabase
      .from("users")
      .select(
        "id, email, full_name, role, block, floor, room_number, department, is_active, password_hash"
      )
      .eq("email", email)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data || !verifyPassword(parsed.data.password, data.password_hash)) {
      return NextResponse.json(
        { error: INVALID_CREDENTIALS_MESSAGE },
        { status: 401 }
      );
    }

    await setSessionCookie(data.id);

    const user: PublicUser = {
      id: data.id,
      email: data.email,
      full_name: data.full_name,
      role: data.role as UserRole,
      block: data.block,
      floor: data.floor,
      room_number: data.room_number,
      department: data.department,
    };

    return NextResponse.json({
      user,
      redirectTo: ROLE_HOME_PATHS[user.role],
    });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Unable to sign in right now.") },
      { status: 500 }
    );
  }
}
