import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { fetchUserMap, getApiErrorMessage } from "@/lib/complaints";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { AnnouncementAudience, AnnouncementView } from "@/types/hostelloop";

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(160),
  body: z.string().trim().min(5, "Body must be at least 5 characters.").max(3000),
  audience: z
    .enum(["ALL", "HOSTELLER", "MAINTAINER", "WARDEN"])
    .optional()
    .default("ALL"),
  category: z.string().trim().min(1).max(60).optional().default("General"),
  is_pinned: z.boolean().optional().default(false),
  expires_at: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),
});

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("announcements")
      .select("*")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    if (user.role !== "WARDEN") {
      query = query.in("audience", ["ALL", user.role]);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = data ?? [];
    const userMap = await fetchUserMap(rows.map((a) => a.created_by));

    const announcements: AnnouncementView[] = rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      audience: row.audience as AnnouncementAudience,
      category: row.category,
      is_pinned: row.is_pinned,
      created_by: row.created_by,
      created_by_name: userMap.get(row.created_by)?.full_name ?? "Hostel Warden",
      created_at: row.created_at,
      expires_at: row.expires_at,
    }));

    return NextResponse.json({ announcements });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to load announcements.") },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(["WARDEN"]);
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createAnnouncementSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid announcement payload." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("announcements")
      .insert({
        title: parsed.data.title,
        body: parsed.data.body,
        audience: parsed.data.audience,
        category: parsed.data.category,
        is_pinned: parsed.data.is_pinned,
        created_by: user.id,
        expires_at:
          parsed.data.expires_at && parsed.data.expires_at.length > 0
            ? parsed.data.expires_at
            : null,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create announcement." },
        { status: 500 }
      );
    }

    const announcement: AnnouncementView = {
      id: data.id,
      title: data.title,
      body: data.body,
      audience: data.audience as AnnouncementAudience,
      category: data.category,
      is_pinned: data.is_pinned,
      created_by: data.created_by,
      created_by_name: user.full_name,
      created_at: data.created_at,
      expires_at: data.expires_at,
    };

    return NextResponse.json({ announcement }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to create announcement.") },
      { status: 500 }
    );
  }
}
