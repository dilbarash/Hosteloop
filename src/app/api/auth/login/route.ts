import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";
import { ROLE_HOME_PATHS } from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { PublicUser, UserRole } from "@/types/hostelloop";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login payload." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const supabase = getSupabaseAdmin();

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
        { error: "No active HostelLoop account found for that email." },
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
