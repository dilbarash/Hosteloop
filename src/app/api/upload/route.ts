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

function matchesImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    // RIFF....WEBP
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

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

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesImageSignature(bytes, file.type)) {
      return NextResponse.json(
        { error: "File contents do not match a valid JPEG, PNG, or WebP image." },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type] ?? "jpg";
    const storagePath = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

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
