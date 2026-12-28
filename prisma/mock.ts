// Adds sample data only; nothing is deleted. Run: npx tsx prisma/mock.ts
import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import { randomBytes } from "crypto";

const db = new PrismaClient();

// department: [post, post, event, event]
const DATA: Record<string, [string, string, string, string]> = {
  "ADMIN": ["Please wear your company ID at all gates. Visitors must log in at the guard house and be escorted.", "January gate pass requests are now open. Submit forms to Admin before Friday.", "ID Validation", "Office Housekeeping Day"],
  "HUMAN RESOURCE": ["Leave requests for February must be filed by January 15.", "Welcome to our new hires. Orientation covers safety rules, GMP and company policies.", "New Hire Orientation", "Employee Town Hall"],
  "PURCHASING": ["Cut-off for purchase requests is every Wednesday, 3:00 PM.", "Annual supplier accreditation has started. Send updated supplier documents for review.", "Supplier Accreditation Review", "Purchase Planning Meeting"],
  "MECHANICAL": ["Preventive maintenance of conveyors and bucket elevators is scheduled this week.", "Report unusual noise, vibration or heat from equipment immediately. Do not wait for the next inspection.", "Conveyor Preventive Maintenance", "Bearing and Gearbox Inspection"],
  "WAREHOUSE": ["Follow FIFO on all stocks. Keep pallets away from walls and aisles clear.", "Month-end inventory count: update bin cards before the count starts.", "Inventory Count", "Warehouse Deep Cleaning"],
  "QCA-QC": ["Check moisture content of every incoming grain delivery before unloading.", "Calibrate moisture meters and weighing scales, and record results in the logbook.", "Instrument Calibration", "Sampling Refresher Training"],
  "QCA-QA": ["Internal Audit Day is coming. Prepare records, SOPs and corrective action reports.", "GMP reminder: hairnets, clean uniforms and handwashing are required in production areas.", "Internal Audit Day", "GMP Walkthrough"],
  "QCA-RND": ["Product trial results are ready for review. Please submit your observations.", "Keep trial samples labeled with date, batch and analyst name.", "Product Trial", "Trial Results Review"],
  "PRODUCTION": ["Wear complete PPE on the floor. Check machine guards before start-up.", "Clean as you go. Remove grain spills and dust before every shift turnover.", "Shift Safety Briefing", "Production Planning"],
  "KAIZEN": ["5S audit starts next week. Sort, Set in Order, Shine, Standardize, Sustain.", "Submit your improvement suggestions this month. Small ideas count.", "5S Audit", "Kaizen Idea Review"],
  "ELECTRICAL": ["Always apply lockout/tagout before working on electrical equipment.", "Panel rooms must stay dry, clean and free of stored items.", "Panel Inspection", "Lockout/Tagout Training"],
  "E-SYSTEM DEV": ["Change your password regularly and never share your account.", "Please report system errors with a screenshot and the time it happened.", "System Maintenance", "User Feedback Session"],
};

const GENERAL: [string, string][] = [
  ["General Cleaning Day", "All departments will clean their assigned areas. Proper waste segregation is required."],
  ["Fire and Earthquake Drill", "Know your nearest exit and assembly point. Follow your floor marshal."],
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Do not add mock data in production.");
  const mock = { email: { endsWith: "@mock.atlanticgrains.com" } };
  if (await db.post.findFirst({ where: { author: mock } })) {
    console.log("Mock data already exists.");
    return;
  }
  // Remove accounts left over from a run that stopped before creating any posts.
  await db.user.deleteMany({ where: mock });
  const password = "Aa1!" + randomBytes(9).toString("base64url");
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const roles = Object.fromEntries((await db.role.findMany()).map((r) => [r.name, r.id]));
  const departments = await db.department.findMany({ where: { name: { in: Object.keys(DATA) } }, orderBy: { id: "asc" } });

  let n = 0;
  const user = (email: string, fullName: string, roleId: number, departmentId: number, position: string) =>
    db.user.create({
      data: { email: `${email}@mock.atlanticgrains.com`, fullName, employeeId: `MK-${String(++n).padStart(3, "0")}`, position, roleId, departmentId, passwordHash, mustChangePassword: false },
    });

  const admins = [
    await user("admin1", "Sample Admin One", roles.ADMIN, departments[0].id, "HR Officer"),
    await user("admin2", "Sample Admin Two", roles.ADMIN, departments[1].id, "Admin Officer"),
  ];

  const day = (offset: number) => new Date(2027, 0, 4 + offset, 9);

  for (const [i, dept] of departments.entries()) {
    // "ADMIN" staff need their own prefix, or they would clash with the admin1 and admin2 accounts.
    const slug = dept.name === "ADMIN" ? "adminstaff" : dept.name.toLowerCase().replace(/[^a-z]/g, "");
    const staff = [
      await user(`${slug}1`, `${dept.name} Staff One`, roles.EMPLOYEE, dept.id, "Staff"),
      await user(`${slug}2`, `${dept.name} Staff Two`, roles.EMPLOYEE, dept.id, "Staff"),
    ];
    const [first, second, eventA, eventB] = DATA[dept.name];
    for (const [j, body] of [first, second].entries()) {
      await db.post.create({
        data: {
          authorId: admins[j].id, type: "UPDATE", category: "OPERATIONS", body,
          departments: { create: [{ departmentId: dept.id }] },
          comments: { create: [{ authorId: staff[j].id, body: j === 0 ? "Noted, thank you." : "Copy. We will comply." }] },
        },
      });
    }
    for (const [j, title] of [eventA, eventB].entries()) {
      await db.event.create({
        data: { title: `${dept.name}: ${title}`, description: "Sample event.", location: "Plant", startsAt: day(i + j * 12), createdById: admins[j].id },
      });
    }
    // Two posts waiting for approval, so the Approvals page has something to show.
    if (i < 2) {
      await db.post.create({
        data: { authorId: staff[0].id, type: "POST", category: "GENERAL", status: "PENDING", body: "Our area is clean and ready for the 5S check.", departments: { create: [{ departmentId: dept.id }] } },
      });
    }
  }

  for (const [j, [title, body]] of GENERAL.entries()) {
    await db.post.create({
      data: { authorId: admins[j].id, type: "ANNOUNCEMENT", category: "REMINDER", title, body, pinnedAt: new Date(), pinnedById: admins[j].id },
    });
  }

  console.log(`Added mock data for ${departments.length} departments.`);
  console.log("Sample logins: admin1@mock.atlanticgrains.com, production1@mock.atlanticgrains.com");
  console.log(`Password for all mock accounts: ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
