import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Unable to verify session.") },
      { status: 500 }
    );
  }
}
