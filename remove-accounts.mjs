// Keeps only the E-SYSTEM DEV developer account. Preview by default; add --delete to really delete.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const confirmed = process.argv.includes("--delete");

try {
  const users = await db.user.findMany({ include: { role: true, department: true }, orderBy: { employeeId: "asc" } });
  const keep = users.filter((u) => u.role.name === "DEVELOPER" && u.department?.name === "E-SYSTEM DEV");
  const show = (u) => console.log(`  ${u.employeeId}  ${u.fullName}  (${u.role.name}, ${u.department?.name ?? "no department"})`);

  if (keep.length !== 1) {
    console.log(`Stopped: expected exactly 1 E-SYSTEM DEV developer, found ${keep.length}. Nothing was deleted.`);
    users.forEach(show);
    process.exitCode = 1;
  } else {
    const ids = users.filter((u) => u.id !== keep[0].id).map((u) => u.id);
    console.log("KEEP:");
    show(keep[0]);
    console.log(`\nDELETE (${ids.length}):`);
    users.filter((u) => u.id !== keep[0].id).forEach(show);
    const posts = await db.post.count({ where: { authorId: { in: ids } } });
    const comments = await db.comment.count({ where: { authorId: { in: ids } } });
    const events = await db.event.count({ where: { createdById: { in: ids } } });
    console.log(`\nAlso deleted with them: ${posts} posts, ${comments} comments, ${events} events.`);

    if (!confirmed) {
      console.log("\nPreview only. Nothing was deleted.");
    } else {
      // Content first, because the database will not delete a user who still owns posts, comments or events.
      await db.$transaction([
        db.comment.deleteMany({ where: { authorId: { in: ids } } }),
        db.event.deleteMany({ where: { createdById: { in: ids } } }),
        db.post.deleteMany({ where: { authorId: { in: ids } } }),
        db.seenItem.deleteMany({ where: { userId: { in: ids } } }),
        db.user.deleteMany({ where: { id: { in: ids } } }),
      ]);
      console.log("\nDone.");
    }
  }
} finally {
  await db.$disconnect();
}
