import { NextResponse } from "next/server";
import { getEventById, updateEvent } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const event = await getEventById(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    return NextResponse.json({ event });
  } catch (error) {
    console.error("GET /api/events/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to load event." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      title?: unknown;
      memo?: unknown;
      dates?: unknown;
    };

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const memo = typeof body.memo === "string" ? body.memo.trim() : "";

    if (!title || title.length > 120) {
      return NextResponse.json(
        { error: "Title must be between 1 and 120 characters." },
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
      .map((item) => {
        if (typeof item === "string") {
          return { label: item.trim() };
        }
        if (item && typeof item === "object") {
          const rec = item as { id?: unknown; label?: unknown };
          const label = typeof rec.label === "string" ? rec.label.trim() : "";
          const parsedId =
            typeof rec.id === "number" && Number.isInteger(rec.id)
              ? rec.id
              : undefined;
          return { id: parsedId, label };
        }
        return { label: "" };
      })
      .filter((item) => item.label.length > 0)
      .slice(0, 50);

    if (dates.length === 0) {
      return NextResponse.json(
        { error: "At least one candidate date is required." },
        { status: 400 }
      );
    }

    const updated = await updateEvent(id, { title, memo, dates });
    if (!updated) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    return NextResponse.json({ event: updated });
  } catch (error) {
    console.error("PATCH /api/events/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update event." },
      { status: 500 }
    );
  }
}
