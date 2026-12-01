import { EditEventView } from "@/components/EditEventView";
import { EventNotFound } from "@/components/EventNotFound";
import { getEventById } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await getEventById(id);

  if (!event) {
    return <EventNotFound />;
  }

  return <EditEventView initialEvent={event} />;
}
