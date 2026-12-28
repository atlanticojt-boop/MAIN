"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Result = { id: string; title: string; author: string };

// Inline styles so it looks right even if the generated CSS is out of date.
const box: React.CSSProperties = { position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, maxHeight: "20rem", overflowY: "auto", background: "#fff", color: "#0f172a", borderRadius: 12, boxShadow: "0 10px 25px rgba(0,0,0,.2)", zIndex: 50, fontSize: "0.875rem" };
const row: React.CSSProperties = { display: "block", padding: "0.6rem 1rem", borderBottom: "1px solid #e2e8f0" };

// Marks every match of the typed text. Plain React text, so post content is never run as HTML.
function Highlight({ text, term }: { text: string; term: string }) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return <>{parts.map((part, i) => (i % 2 ? <mark key={i} style={{ background: "#fde68a", color: "inherit" }}>{part}</mark> : part))}</>;
}

export default function SearchBar() {
  const [active, setActive] = useState(-1);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ q: string; results: Result[]; failed?: boolean } | null>(null);
  const path = usePathname();

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    const term = q.trim();
    if (!term) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        setFound({ q: term, results: data.results });
      } catch {
        if (!ctrl.signal.aborted) setFound({ q: term, results: [], failed: true });
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  const term = q.trim();
  const ready = found && found.q === term;

  const results = ready ? found.results : [];

  // A new search starts with nothing selected.
  useEffect(() => setActive(-1), [found, q]);
  useEffect(() => {
    if (active >= 0) document.getElementById(`search-result-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return setOpen(false);
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? results.length - 1 : (i + step + results.length) % results.length));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      setOpen(false);
      router.push(`/posts/${results[active].id}`);
    }
  }

  return (
    <form
      action="/search"
      role="search"
      style={{ position: "relative", flex: "1 1 0", minWidth: 0, maxWidth: "26rem", margin: "0 0.75rem" }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={onKeyDown}
    >
      <input type="search" name="q" value={q} maxLength={100} autoComplete="off" aria-label="Search posts" placeholder="🔍 Search posts…"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        style={{ width: "100%", borderRadius: 9999, background: "#fff", color: "#0f172a", padding: "0.5rem 1rem", fontSize: "0.875rem" }} />
      {open && term && (
        <div style={box}>
          {!ready ? (
            <p style={row}>Searching…</p>
          ) : found.results.length === 0 ? (
            <p style={row}>{found.failed ? "Search failed. Try again." : "Search not found"}</p>
          ) : (
            found.results.map((r, i) => (
              <Link key={r.id} href={`/posts/${r.id}`} onClick={() => setOpen(false)}
                id={`search-result-${i}`} onMouseEnter={() => setActive(i)}
                style={{ ...row, background: i === active ? "#d1fae5" : "#fff" }}>
                <strong style={{ display: "block" }}><Highlight text={r.title} term={term} /></strong>
                <span style={{ color: "#64748b", fontSize: "0.75rem" }}><Highlight text={r.author} term={term} /></span>
              </Link>
            ))
          )}
        </div>
      )}
    </form>
  );
}
