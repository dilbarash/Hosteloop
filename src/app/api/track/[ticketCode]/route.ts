import { NextRequest, NextResponse } from "next/server";
import { getApiErrorMessage } from "@/lib/complaints";
import { getPublicTicketByCode } from "@/lib/track";

interface RouteContext {
  params: Promise<{ ticketCode: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { ticketCode } = await context.params;

  try {
    const result = await getPublicTicketByCode(ticketCode);

    if (result.status === "invalid") {
      return NextResponse.json(
        { error: "Invalid ticket code format." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (result.status === "not_found") {
      return NextResponse.json(
        { error: "Ticket not found or not available for public tracking." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { ticket: result.ticket },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Unable to load public ticket status.") },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
