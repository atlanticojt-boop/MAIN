"use client";

import { useEffect, useState } from "react";

export default function LoginClock() {
  // Empty until mounted, so the server and browser never render different times.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const hour = now?.getHours() ?? 0;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <p className="mb-4 text-sm font-semibold text-lime-200" style={{ minHeight: "1.25rem" }}>
      {now && `${greeting} · ${now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} · ${now.toLocaleTimeString("en-US")}`}
    </p>
  );
}
