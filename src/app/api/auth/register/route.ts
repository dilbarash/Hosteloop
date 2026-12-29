import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";
import { ROLE_HOME_PATHS } from "@/lib/constants";
import { hashPassword } from "@/lib/password";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { PublicUser } from "@/types/hostelloop";

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  block: z.string().trim().min(1, "Block is required.").max(20),
  floor: z.coerce
    .number()
    .int("Floor must be a whole number.")
    .min(0, "Floor must be between 0 and 20.")
    .max(20, "Floor must be between 0 and 20."),
  room: z.string().trim().min(1, "Room number is required.").max(30),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    if (email.endsWith("@hostelloop.demo")) {
      return NextResponse.json(
        { error: "Demo domain emails (@hostelloop.demo) are reserved." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Check for duplicate email before inserting
    const { data: existing, error: existingError } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json({ error: existingError.message }, { status: 500 });
    }

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(parsed.data.password);

    // ALWAYS enforce HOSTELLER server-side; ignore any role sent by client
    const { data: created, error: insertError } = await supabase
      .from("users")
      .insert({
        email,
        full_name: parsed.data.name,
        role: "HOSTELLER",
        block: parsed.data.block.toUpperCase(),
        floor: parsed.data.floor,
        room_number: parsed.data.room.toUpperCase(),
        department: null,
        password_hash: passwordHash,
        is_active: true,
      })
      .select("id, email, full_name, role, block, floor, room_number, department")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "An account with this email already exists." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    await setSessionCookie(created.id);

    const user: PublicUser = {
      id: created.id,
      email: created.email,
      full_name: created.full_name,
      role: "HOSTELLER",
      block: created.block,
      floor: created.floor,
      room_number: created.room_number,
      department: created.department,
    };

    return NextResponse.json(
      {
        user,
        redirectTo: ROLE_HOME_PATHS.HOSTELLER,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Unable to create account right now.") },
      { status: 500 }
    );
  }
}
