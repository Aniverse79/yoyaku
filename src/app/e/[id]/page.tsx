import type { Metadata } from "next";
import { EventNotFound } from "@/components/EventNotFound";
import { EventView } from "@/components/EventView";
import { getEventById } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) {
    return { title: "Event Not Found — Yoyaku" };
  }
  return {
    title: `${event.title} — Yoyaku`,
    description: event.memo || "かんたん日程調整・出欠表",
  };
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const event = await getEventById(id);

  if (!event) {
    return <EventNotFound />;
  }

  return (
    <EventView initialEvent={event} justCreated={sp.created === "1"} />
  );
}
