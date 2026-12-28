"use client";

import { useEffect, useState } from "react";
import type { EventDTO } from "@/lib/event-meta";
import EventCard from "./EventCard";
import EventForm from "./EventForm";

type Item = EventDTO;

const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function EventCalendar({ events, canCreate }: { events: Item[]; canCreate: boolean }) {
  const [popup, setPopup] = useState<"day" | "new" | null>(null);
  // Dates depend on the viewer's time zone, so the calendar is drawn in the browser only.
  const [today, setToday] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date | null>(null);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    const now = new Date();
    setToday(now);
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(key(now));

    // Links like /events#event-123 (from the right column) open that event's day.
    const openLinked = () => {
      const found = events.find((e) => `#event-${e.id}` === window.location.hash);
      if (!found) return;
      const date = new Date(found.startsAt);
      setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      setSelected(key(date));
      setPopup("day");
      setTimeout(() => document.getElementById(`event-${found.id}`)?.scrollIntoView({ block: "center" }), 50);
    };
    const onClick = (ev: MouseEvent) => {
      if ((ev.target as Element).closest('a[href*="#event-"]')) setTimeout(openLinked, 100);
    };
    openLinked();
    window.addEventListener("hashchange", openLinked);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", openLinked);
      document.removeEventListener("click", onClick);
    };
    // Runs once on load; the calendar keeps the day the person picks after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPopup(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (!today || !month) return <p className="p-8 text-center text-sm text-slate-500">Loading calendar…</p>;

  // Multi-day events appear on every day they cover.
  const byDay = new Map<string, Item[]>();
  for (const e of events) {
    const start = new Date(e.startsAt);
    const end = e.endsAt ? new Date(e.endsAt) : start;
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    for (let i = 0; i < 62 && (i === 0 || day <= end); i++) {
      byDay.set(key(day), [...(byDay.get(key(day)) ?? []), e]);
      day.setDate(day.getDate() + 1);
    }
  }

  const year = month.getFullYear();
  const m = month.getMonth();
  const cells: (Date | null)[] = [
    ...Array<null>(month.getDay()).fill(null),
    ...Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, i) => new Date(year, m, i + 1)),
  ];
  const [sy, sm, sd] = selected.split("-").map(Number);
  const picked = byDay.get(selected) ?? [];

  const go = (date: Date, day = new Date(date.getFullYear(), date.getMonth(), 1)) => {
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelected(key(day));
  };
  const nav = "min-h-10 rounded-lg bg-white px-3 text-sm font-semibold text-[#1f4d3c] ring-1 ring-emerald-900/10 hover:bg-[#d2e5d8]";

  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-[#e0ebe4] p-3 shadow-sm ring-1 ring-emerald-900/10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-bold text-[#12352a]" aria-live="polite">
            {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </h2>
          <button type="button" aria-label="Previous month" className={nav} onClick={() => go(new Date(year, m - 1, 1))}>‹</button>
          <button type="button" className={nav} onClick={() => go(today, today)}>Today</button>
          <button type="button" aria-label="Next month" className={nav} onClick={() => go(new Date(year, m + 1, 1))}>›</button>
          {canCreate && (
            <button type="button" onClick={() => setPopup("new")} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800">+ Event</button>
          )}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="pb-1 text-center text-xs font-semibold text-[#3f5f52]">{d}</div>
          ))}
          {cells.map((date, i) => {
            if (!date) return <div key={`blank${i}`} />;
            const list = byDay.get(key(date)) ?? [];
            const active = key(date) === selected;
            return (
              <button
                key={key(date)}
                type="button"
                onClick={() => { setSelected(key(date)); setPopup("day"); }}
                aria-pressed={active}
                aria-label={`${date.toDateString()}, ${list.length} event${list.length === 1 ? "" : "s"}`}
                className={`flex min-h-14 min-w-0 flex-col items-stretch gap-0.5 rounded-lg p-1 text-left sm:min-h-28 ${active ? "bg-[#c5dccd] ring-2 ring-emerald-700" : "bg-white hover:bg-[#f0f6f2]"}`}
              >
                <span className={`flex h-6 w-6 items-center justify-center self-start rounded-full text-xs font-semibold ${key(date) === key(today) ? "bg-emerald-700 text-white" : "text-[#12352a]"}`}>
                  {date.getDate()}
                </span>
                {list.length > 0 && <span aria-hidden="true" className="mx-auto h-2 w-2 rounded-full bg-emerald-700 sm:hidden" />}
                {list.slice(0, 2).map((e) => (
                  <span key={e.id} className="hidden truncate rounded bg-emerald-100 px-1 text-[11px] text-emerald-900 sm:block">{e.title}</span>
                ))}
                {list.length > 2 && <span className="hidden text-[11px] text-[#3f5f52] sm:block">+{list.length - 2} more</span>}
              </button>
            );
          })}
        </div>
      </section>

      {popup && (
        <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-emerald-950/50 p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && setPopup(null)}>
          <div role="dialog" aria-modal="true" aria-label={popup === "new" ? "New event" : "Events on this day"} className="w-full max-w-lg rounded-2xl bg-[#e0ebe4] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-[#12352a]">
                {popup === "new" ? "New event" : new Date(sy, sm, sd).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              </h3>
              <button type="button" autoFocus onClick={() => setPopup(null)} className={nav}>Close</button>
            </div>
            {popup === "new" ? (
              <div className="rounded-2xl bg-white p-4"><EventForm onDone={() => setPopup(null)} /></div>
            ) : picked.length === 0 ? (
              <p className="text-sm text-slate-700">No events on this day.</p>
            ) : (
              <div className="space-y-3">
                {picked.map((e) => <EventCard key={e.id} event={e} past={new Date(e.endsAt ?? e.startsAt) < today} />)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
