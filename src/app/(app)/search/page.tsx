import PostCard from "@/components/feed/PostCard";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/guards";
import { audience } from "@/lib/post-access";
import { postInclude, toDTO } from "@/lib/posts";

const LIMIT = 30;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const user = await requirePageUser();
  const { q: raw } = await searchParams;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 100);

  // Same visibility rules as the feed: only posts this user is allowed to see.
  const rows = q
    ? await db.post.findMany({
        where: {
          deletedAt: null,
          AND: [
            audience(user),
            { OR: [{ status: "APPROVED" }, { authorId: user.id }] },
            {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { body: { contains: q, mode: "insensitive" } },
                { author: { fullName: { contains: q, mode: "insensitive" } } },
              ],
            },
          ],
        },
        include: postInclude,
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take: LIMIT,
      })
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold text-emerald-950">Search posts</h1>
      <form action="/search" role="search" className="flex gap-2">
        <input key={q} type="search" name="q" defaultValue={q} maxLength={100} aria-label="Search posts" placeholder="Title, words in the post, or author"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900" />
        <button className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Search</button>
      </form>
      {q && (
        <p className="text-sm text-slate-500">
          {rows.length === 0 ? `No posts found for “${q}”.` : rows.length === LIMIT ? `Showing the ${LIMIT} newest matches.` : `${rows.length} found.`}
        </p>
      )}
      {rows.map((r) => {
        const p = toDTO(r, user);
        return <PostCard key={p.id + p.updatedAt} post={p} />;
      })}
    </div>
  );
}
