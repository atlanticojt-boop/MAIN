"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { PostDTO } from "@/lib/post-meta";

type Props = {
  knownIds: string[];
  since: string | null; // publish time of the oldest post on the first page
  query: string; // same filters as the feed, for /api/posts
};

export default function NewPosts({ knownIds, since, query }: Props) {
  const router = useRouter();
  const [latest, setLatest] = useState<PostDTO[]>([]);
  const [loading, startRefresh] = useTransition();

  useEffect(() => {
    setLatest([]);
    let cancelled = false;
    async function check() {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/posts?${query}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setLatest(data.posts);
      } catch {
        // Offline for a moment: try again on the next round.
      }
    }
    const timer = setInterval(check, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [query]);

  // Older posts that slide up after a deletion are not counted.
  const count = latest.filter((p) => !knownIds.includes(p.id) && (!since || p.publishedAt >= since)).length;
  if (count === 0) return null;

  return (
    // Inline styles so it looks right even if the generated CSS is out of date.
    <button
      type="button"
      disabled={loading}
      onClick={() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        startRefresh(() => router.refresh());
      }}
      style={{ position: "fixed", top: 80, left: "50%", transform: "translateX(-50%)", zIndex: 30, whiteSpace: "nowrap", background: "#047857", color: "#fff", borderRadius: 9999, padding: "0.6rem 1.25rem", fontSize: "0.875rem", fontWeight: 600, boxShadow: "0 8px 20px rgba(0,0,0,.25)" }}
    >
      {loading ? "Loading…" : `↑ ${count === 1 ? "1 new post" : `${count} new posts`}`}
    </button>
  );
}
