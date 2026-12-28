import { NextResponse } from "next/server";
import { withApi } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/guards";
import { audience } from "@/lib/post-access";

export const GET = withApi(async (req) => {
  const user = await requireUser();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (!q) return NextResponse.json({ results: [] });

  // Same visibility rules as the feed.
  const rows = await db.post.findMany({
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
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: 8,
    select: { id: true, title: true, body: true, author: { select: { fullName: true } } },
  });

  return NextResponse.json({
    results: rows.map((r) => ({ id: r.id, title: r.title ?? r.body.slice(0, 60), author: r.author.fullName })),
  });
});
