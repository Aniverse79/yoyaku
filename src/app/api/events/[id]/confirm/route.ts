import { NextResponse } from "next/server";
import { setConfirmedDate } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { confirmedDateId?: unknown };

    let confirmedDateId: number | null = null;
    if (body.confirmedDateId === null || body.confirmedDateId === undefined) {
      confirmedDateId = null;
    } else if (
      typeof body.confirmedDateId === "number" &&
      Number.isInteger(body.confirmedDateId) &&
      body.confirmedDateId > 0
    ) {
      confirmedDateId = body.confirmedDateId;
    } else {
      return NextResponse.json(
        { error: "Invalid confirmedDateId." },
        { status: 400 }
      );
    }

    const event = await setConfirmedDate(id, confirmedDateId);
    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    return NextResponse.json({ event });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_DATE_ID") {
      return NextResponse.json(
        { error: "Candidate date does not belong to this event." },
        { status: 400 }
      );
    }
    console.error("PATCH /api/events/[id]/confirm failed:", error);
    return NextResponse.json(
      { error: "Failed to update confirmed date." },
      { status: 500 }
    );
  }
}
