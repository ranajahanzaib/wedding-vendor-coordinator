import "dotenv/config";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { db, pool } from "../lib/db";
import { project } from "../lib/projection";
import { event, member, record, user, workspace } from "../lib/schema";
import { localInstant } from "../lib/time";
const password = process.env.DEMO_PASSWORD;
if (
  process.env.NODE_ENV === "production" ||
  !password ||
  password.length < 16 ||
  !["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(process.env.DATABASE_URL ?? "postgresql://invalid").hostname,
  )
) {
  throw Error(
    "Seeding requires a local development database and a DEMO_PASSWORD of at least 16 characters.",
  );
}
const email = "demo@thirteen.local";
const existing = await db.select().from(user).where(eq(user.email, email));
let uid = existing[0]?.id;
if (!uid) {
  const result = await auth.api.signUpEmail({
    body: { email, password, name: "Demo Coordinator" },
  });
  uid = result.user.id;
}
const wid = "demo-workspace",
  eid = "demo-wedding";
if (!(await db.select().from(workspace).where(eq(workspace.id, wid))).length) {
  const d = new Date();
  d.setMonth(d.getMonth() + 8);
  const date = d.toISOString().slice(0, 10);
  await db.transaction(async (tx) => {
    await tx
      .insert(workspace)
      .values({ id: wid, name: "Demonstration workspace", demo: true });
    await tx
      .insert(member)
      .values({ workspaceId: wid, userId: uid, role: "owner" });
    await tx
      .insert(event)
      .values({
        id: eid,
        workspaceId: wid,
        name: "Olivia & James",
        date,
        timezone: "America/New_York",
        venue: "The Glasshouse Estate",
        currency: "USD",
        guests: 117,
        adults: 105,
        children: 12,
        budget: 6500000,
      });
    const vendors = [
      ["The Glasshouse Estate", "Venue", "Booked"],
      ["Juniper Table Catering", "Catering", "Shortlisted"],
      ["Maison Olive Kitchen", "Catering", "Quote received"],
      ["Frame & Field Studio", "Photography", "Booked"],
      ["Velvet Hour Ensemble", "Entertainment", "Booked"],
      ["Stem & Stone Floral", "Florist", "Booked"],
      ["Everlight Films", "Photography", "Contacted"],
      ["Golden Hour Beauty", "Beauty", "Shortlisted"],
      ["Pearl Paper Studio", "Stationery", "Booked"],
      ["Northline Coaches", "Transport", "Contacted"],
      ["Citrus & Cream Cakes", "Cake", "Booked"],
      ["Gather Rental Co.", "Rentals", "Quote received"],
      ["Morgan Event Services", "Coordination", "Booked"],
    ];
    const rows: (typeof record.$inferInsert)[] = [];
    const add = (kind: string, data: Record<string, unknown>, id: string) =>
      rows.push({ id, eventId: eid, kind, data });
    vendors.forEach(([name, category, status], i) =>
      add(
        "vendor",
        {
          name,
          category,
          status,
          contact: ["Avery Morgan", "Jordan Ellis", "Taylor Reed"][i % 3],
          email: "hello@vendor" + (i + 1) + ".example",
          phone: "(212) 555-01" + String(i).padStart(2, "0"),
          notes: "Fictional demonstration vendor",
        },
        "vendor-" + i,
      ),
    );
    add(
      "quote",
      {
        name: "Juniper signature menu",
        vendor: "Juniper Table Catering",
        category: "Catering",
        status: "Pending",
        lines: [
          { id: "food", name: "Food", unit: "guest", amount: 8000 },
          {
            id: "service",
            name: "Service charge",
            unit: "percent",
            amount: 2000,
            bases: ["food"],
          },
          {
            id: "tax",
            name: "Illustrative tax",
            unit: "percent",
            amount: 800,
            bases: ["food", "service"],
          },
          { id: "rent", name: "Rentals", unit: "fixed", amount: 40000 },
        ],
      },
      "quote-1",
    );
    add(
      "quote",
      {
        name: "Maison seasonal menu",
        vendor: "Maison Olive Kitchen",
        category: "Catering",
        status: "Pending",
        lines: [
          { id: "food", name: "Adult menu", unit: "adult", amount: 9200 },
          { id: "child", name: "Child menu", unit: "child", amount: 3500 },
          { id: "staff", name: "Staffing", unit: "fixed", amount: 85000 },
        ],
      },
      "quote-2",
    );
    add(
      "quote",
      {
        name: "Estate rental",
        vendor: "The Glasshouse Estate",
        category: "Venue",
        status: "Accepted",
        lines: [
          { id: "base", name: "Venue rental", unit: "fixed", amount: 1250000 },
        ],
      },
      "quote-3",
    );
    add(
      "payment",
      { name: "Venue deposit", amount: 375000, status: "Paid", date },
      "payment-1",
    );
    add(
      "payment",
      { name: "Venue balance", amount: 875000, status: "Scheduled", date },
      "payment-2",
    );
    const activities = [
      "Venue access",
      "Florist arrival",
      "Decoration installation",
      "Catering setup",
      "Photography arrival",
      "Final venue inspection",
      "Guest arrival",
      "Ceremony",
      "Cocktail hour",
      "Reception",
      "Dinner",
      "First dance",
      "Reception ends",
      "Teardown completed",
    ];
    const hours = [
      "08:00",
      "09:00",
      "09:30",
      "11:00",
      "11:30",
      "12:00",
      "14:30",
      "15:00",
      "16:00",
      "17:00",
      "18:00",
      "19:30",
      "22:00",
      "23:00",
    ];
    activities.forEach((name, i) =>
      add(
        "activity",
        {
          name,
          start: localInstant(
            date + "T" + hours[i] + ":00",
            "America/New_York",
          ),
          minutes: i === 2 ? 180 : 30,
          vendor: i === 2 ? "Stem & Stone Floral" : "",
          location: i === 2 || i === 5 ? "Reception hall" : "Estate",
          predecessors: i === 5 ? ["act-2"] : [],
        },
        "act-" + i,
      ),
    );
    [
      "Confirm florist arrival",
      "Collect final guest count",
      "Review venue access plan",
      "Confirm equipment list",
    ].forEach((name, i) =>
      add("task", { name, status: i === 3 ? "Done" : "Open" }, "task-" + i),
    );
    [80, 117, 150].forEach((n) =>
      add(
        "scenario",
        {
          name: n + " guests",
          guests: n,
          adults: n - 12,
          children: 12,
          hours: 5,
        },
        "scenario-" + n,
      ),
    );
    await tx.insert(record).values(rows);
    for (const kind of [
      "vendor",
      "quote",
      "activity",
      "payment",
      "expense",
      "scenario",
    ])
      for (const row of rows.filter((r) => r.kind === kind))
        await project(tx, row);
    for (const row of rows.filter((r) => r.kind === "activity"))
      await project(tx, row);
  });
}
for (const [id, kind, data] of [
  [
    "demo-contract-venue",
    "contract",
    {
      name: "Estate agreement",
      vendor: "The Glasshouse Estate",
      quoteId: "quote-3",
      amount: 1250000,
      status: "Signed",
    },
  ],
  [
    "demo-allocation-venue",
    "allocation",
    { name: "Venue allocation", amount: 1500000 },
  ],
  [
    "demo-allocation-contingency",
    "allocation",
    { name: "Contingency", amount: 500000, contingency: true },
  ],
] as [string, string, Record<string, unknown>][]) {
  const row = { id, eventId: eid, kind, data };
  await db.transaction(async (tx) => {
    await tx.insert(record).values(row).onConflictDoNothing();
    await project(tx, row);
  });
}
await pool.end();
console.log("Demonstration workspace is ready.");
