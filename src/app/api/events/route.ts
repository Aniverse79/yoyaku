import { NextResponse } from "next/server";
import { createEvent } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      title?: unknown;
      memo?: unknown;
      dates?: unknown;
    };

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const memo = typeof body.memo === "string" ? body.memo.trim() : "";

    if (!title) {
      return NextResponse.json(
        { error: "Title is required." },
        { status: 400 }
      );
    }
    if (title.length > 120) {
      return NextResponse.json(
        { error: "Title must be 120 characters or fewer." },
        { status: 400 }
      );
    }
    if (memo.length > 1000) {
      return NextResponse.json(
        { error: "Memo must be 1000 characters or fewer." },
        { status: 400 }
      );
    }

    const rawDates = Array.isArray(body.dates) ? body.dates : [];
    const dates = rawDates
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => item.length > 0)
      .slice(0, 50);

    if (dates.length === 0) {
      return NextResponse.json(
        { error: "At least one candidate date is required." },
        { status: 400 }
      );
    }

    if (dates.some((d) => d.length > 100)) {
      return NextResponse.json(
        { error: "Each candidate date must be 100 characters or fewer." },
        { status: 400 }
      );
    }

    const event = await createEvent({ title, memo, dates });
    return NextResponse.json({ id: event.id, event }, { status: 201 });
  } catch (error) {
    console.error("POST /api/events failed:", error);
    const detail = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to create event (${detail.slice(0, 160)})` },
      { status: 500 }
    );
  }
}
