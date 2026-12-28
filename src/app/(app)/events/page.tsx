import EventCalendar from "@/components/events/EventCalendar";
import { db } from "@/lib/db";
import { eventInclude, toEventDTO } from "@/lib/events";
import { requirePageUser } from "@/lib/guards";
import { can } from "@/lib/permissions";

export default async function EventsPage() {
  const user = await requirePageUser();
  const now = new Date();
  const events = await db.event.findMany({ include: eventInclude, orderBy: { startsAt: "desc" }, take: 500 });
  // Visiting this page clears the red dot of upcoming events.
  const upcoming = events.filter((e) => (e.endsAt ?? e.startsAt) >= now);
  await db.seenItem.createMany({ data: upcoming.map((e) => ({ userId: user.id, itemId: e.id })), skipDuplicates: true });
  const canCreate = can({ id: user.id, role: user.role }, "event:create");

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <EventCalendar events={events.map((e) => toEventDTO(e, user))} canCreate={canCreate} />
    </div>
  );
}
