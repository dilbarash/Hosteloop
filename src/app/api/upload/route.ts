import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  COMPLAINT_PHOTOS_BUCKET,
  MAX_UPLOAD_SIZE_BYTES,
} from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach an image file in the 'file' field." },
        { status: 400 }
      );
    }

    if (
      !(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)
    ) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 3 MB or smaller." },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type] ?? "jpg";
    const storagePath = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const supabase = getSupabaseAdmin();
    const { error: uploadError } = await supabase.storage
      .from(COMPLAINT_PHOTOS_BUCKET)
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(COMPLAINT_PHOTOS_BUCKET)
      .getPublicUrl(storagePath);

    return NextResponse.json(
      {
        url: publicUrlData.publicUrl,
        path: storagePath,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to upload photo.") },
      { status: 500 }
    );
  }
}
