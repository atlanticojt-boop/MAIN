"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NameEditor({ userId, initial }: { userId: string; initial: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: name }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMessage({ ok: false, text: data.error || "Use 2 to 120 characters." });
        return;
      }
      setMessage({ ok: true, text: "Name saved." });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <label htmlFor="fullName" className="text-xs text-slate-500">Change your name</label>
      <div className="mt-1 flex gap-2">
        <input id="fullName" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="min-w-0 flex-1 rounded-lg border border-emerald-900/15 px-3 py-2 text-sm" />
        <button type="button" onClick={save} disabled={busy || name.trim().length < 2} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Saving…" : "Save name"}
        </button>
      </div>
      {message && <p role="status" className={`mt-1 text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>}
    </div>
  );
}
