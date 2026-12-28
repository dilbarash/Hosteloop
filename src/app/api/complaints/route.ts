import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import {
  fetchUserMap,
  generateTicketCode,
  getApiErrorMessage,
  logComplaintActivity,
  mapComplaintForRole,
} from "@/lib/complaints";
import {
  ACTIVE_COMPLAINT_STATUSES,
  ALL_STATUSES,
  COMPLAINT_CATEGORIES,
  MAX_ACTIVE_COMPLAINTS_PER_STUDENT,
  PRIORITIES,
} from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { ComplaintRow } from "@/types/hostelloop";

const createComplaintSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(140),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters.")
    .max(2000),
  category: z.enum(COMPLAINT_CATEGORIES as [string, ...string[]]),
  block: z.string().trim().min(1, "Block is required.").max(20),
  floor: z.coerce.number().int().min(0).max(20),
  room_number: z.string().trim().min(1, "Room number is required.").max(30),
  priority: z.enum(PRIORITIES as [string, ...string[]]).optional().default("MEDIUM"),
  photo_url: z
    .string()
    .trim()
    .url()
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "photo_url must use http or https."
    )
    .optional()
    .nullable()
    .or(z.literal("")),
  is_sensitive: z.boolean().optional().default(false),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const supabase = getSupabaseAdmin();
    const { searchParams } = request.nextUrl;
    const checkDuplicate = searchParams.get("checkDuplicate") === "true";

    if (checkDuplicate) {
      const category = searchParams.get("category")?.trim();
      const block = searchParams.get("block")?.trim();
      const floorParam = searchParams.get("floor")?.trim();

      if (!category || !block || floorParam === undefined || floorParam === "") {
        return NextResponse.json(
          {
            error:
              "category, block, and floor query parameters are required when checkDuplicate=true.",
          },
          { status: 400 }
        );
      }

      const floor = Number(floorParam);
      if (!Number.isInteger(floor) || floor < 0 || floor > 20) {
        return NextResponse.json(
          { error: "floor must be an integer between 0 and 20." },
          { status: 400 }
        );
      }

      const { data, error } = await supabase
        .from("complaints")
        .select("*")
        .eq("category", category)
        .ilike("block", block)
        .eq("floor", floor)
        .eq("is_sensitive", false)
        .in("status", [...ACTIVE_COMPLAINT_STATUSES])
        .order("created_at", { ascending: false });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const rows = (data ?? []) as ComplaintRow[];
      const userMap = await fetchUserMap(
        rows.flatMap((r) => [r.reporter_id, r.current_assignee_id])
      );

      let supportedSet = new Set<string>();
      if (rows.length > 0) {
        const { data: supportRows } = await supabase
          .from("complaint_supporters")
          .select("complaint_id")
          .eq("user_id", user.id)
          .in(
            "complaint_id",
            rows.map((r) => r.id)
          );
        supportedSet = new Set((supportRows ?? []).map((s) => s.complaint_id));
      }

      const duplicates = rows.map((row) =>
        mapComplaintForRole(row, user.role, userMap, {
          hasSupported: supportedSet.has(row.id),
          viewerUserId: user.id,
        })
      );

      return NextResponse.json({ duplicates });
    }

    // Normal list mode (role-scoped)
    let query = supabase
      .from("complaints")
      .select("*")
      .order("created_at", { ascending: false });

    const scope = searchParams.get("scope")?.trim();

    if (user.role === "HOSTELLER") {
      if (scope === "public") {
        query = query.eq("is_sensitive", false);
      } else {
        query = query.eq("reporter_id", user.id);
      }
    } else if (user.role === "MAINTAINER") {
      query = query.eq("current_assignee_id", user.id);
    }

    const status = searchParams.get("status")?.trim();
    if (status && (ALL_STATUSES as readonly string[]).includes(status)) {
      query = query.eq("status", status);
    }

    const priority = searchParams.get("priority")?.trim();
    if (priority && (PRIORITIES as readonly string[]).includes(priority)) {
      query = query.eq("priority", priority);
    }

    const category = searchParams.get("category")?.trim();
    if (category && (COMPLAINT_CATEGORIES as readonly string[]).includes(category)) {
      query = query.eq("category", category);
    }

    const block = searchParams.get("block")?.trim();
    if (block) {
      query = query.ilike("block", block);
    }

    const escalated = searchParams.get("escalated");
    if (escalated === "true") {
      query = query.eq("is_escalated", true);
    }

    const search = searchParams.get("search")?.trim();
    if (search) {
      const escaped = search.replaceAll(",", " ");
      query = query.or(
        `ticket_code.ilike.%${escaped}%,title.ilike.%${escaped}%,room_number.ilike.%${escaped}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = (data ?? []) as ComplaintRow[];
    const userMap = await fetchUserMap(
      rows.flatMap((r) => [r.reporter_id, r.current_assignee_id])
    );

    let supportedSet = new Set<string>();
    if (rows.length > 0 && user.role !== "MAINTAINER") {
      const { data: supportRows } = await supabase
        .from("complaint_supporters")
        .select("complaint_id")
        .eq("user_id", user.id)
        .in(
          "complaint_id",
          rows.map((r) => r.id)
        );
      supportedSet = new Set((supportRows ?? []).map((s) => s.complaint_id));
    }

    const complaints = rows.map((row) =>
      mapComplaintForRole(row, user.role, userMap, {
        hasSupported: user.role === "MAINTAINER" ? undefined : supportedSet.has(row.id),
        viewerUserId: user.id,
      })
    );

    return NextResponse.json({ complaints });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to fetch complaints.") },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(["HOSTELLER"]);
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createComplaintSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid complaint payload." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Spam guard: limit each HOSTELLER to at most 5 active open complaints
    const { count: activeCount, error: countError } = await supabase
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("reporter_id", user.id)
      .in("status", [...ACTIVE_COMPLAINT_STATUSES]);

    if (countError) {
      return NextResponse.json({ error: countError.message }, { status: 500 });
    }

    if ((activeCount ?? 0) >= MAX_ACTIVE_COMPLAINTS_PER_STUDENT) {
      return NextResponse.json(
        {
          error: `You already have ${MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active complaints. Please verify or wait for an existing ticket to close before submitting another.`,
        },
        { status: 429 }
      );
    }

    const normalizedBlock = parsed.data.block.toUpperCase();
    const photoUrl =
      parsed.data.photo_url && parsed.data.photo_url.length > 0
        ? parsed.data.photo_url
        : null;

    let createdRow: ComplaintRow | null = null;
    let lastError: string | null = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const ticketCode = generateTicketCode();
      const { data, error } = await supabase
        .from("complaints")
        .insert({
          ticket_code: ticketCode,
          reporter_id: user.id,
          title: parsed.data.title,
          description: parsed.data.description,
          category: parsed.data.category,
          block: normalizedBlock,
          floor: parsed.data.floor,
          room_number: parsed.data.room_number.toUpperCase(),
          status: "SUBMITTED",
          priority: parsed.data.priority,
          photo_url: photoUrl,
          affected_count: 1,
          is_sensitive: parsed.data.is_sensitive,
          version: 1,
        })
        .select("*")
        .single();

      if (!error && data) {
        createdRow = data as ComplaintRow;
        break;
      }

      if (error?.code === "23505") {
        lastError = "Ticket code collision, retrying.";
        continue;
      }

      lastError = error?.message ?? "Failed to create complaint.";
      break;
    }

    if (!createdRow) {
      return NextResponse.json(
        { error: lastError ?? "Unable to generate a unique ticket code." },
        { status: 500 }
      );
    }

    await logComplaintActivity({
      complaintId: createdRow.id,
      actorId: user.id,
      actorRole: user.role,
      action: "CREATED",
      fromStatus: null,
      toStatus: "SUBMITTED",
      message: `Complaint ${createdRow.ticket_code} submitted.`,
      metadata: {
        category: createdRow.category,
        block: createdRow.block,
        floor: createdRow.floor,
        room_number: createdRow.room_number,
      },
    });

    const userMap = await fetchUserMap([user.id]);
    const complaint = mapComplaintForRole(createdRow, user.role, userMap, {
      hasSupported: false,
      viewerUserId: user.id,
    });

    return NextResponse.json({ complaint }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to submit complaint.") },
      { status: 500 }
    );
  }
}
