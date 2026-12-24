import { access, audit, identity, records, scoped } from "@/lib/access";
import { db } from "@/lib/db";
import { project } from "@/lib/projection";
import {
  collaborator,
  event,
  member,
  record,
  user,
  workspace,
} from "@/lib/schema";
import { recordSchemas, validCurrency, validZone } from "@/lib/validation";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
const input = z.object({
  eventId: z.string().optional(),
  action: z.enum([
    "createEvent",
    "save",
    "delete",
    "settings",
    "invite",
    "applySchedule",
    "createWedding",
    "archive",
    "deleteEvent",
    "logExport",
    "restoreSchedule",
    "workspaceSettings",
  ]),
  kind: z
    .enum([
      "vendor",
      "quote",
      "activity",
      "payment",
      "task",
      "scenario",
      "expense",
      "contract",
      "allocation",
    ])
    .optional(),
  id: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
});
export async function GET(req: Request) {
  const a = await access(
    new URL(req.url).searchParams.get("event") ?? undefined,
  );
  if (!a) return new Response("Unauthorized", { status: 401 });
  return NextResponse.json(await records(a.event.id));
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("Invalid input", { status: 400 });
  const p = parsed.data;
  const session = await identity();
  if (!session) return new Response("Unauthorized", { status: 401 });
  if (p.action === "createEvent") {
    const s = z
      .object({
        name: z.string().min(1).max(120),
        date: z.string().regex(/^\d{4}-\d\d-\d\d$/),
        timezone: z.string().min(1),
        venue: z.string(),
        currency: z.string().length(3),
        guests: z.number().int().nonnegative(),
        adults: z.number().int().nonnegative(),
        children: z.number().int().nonnegative(),
        budget: z.number().int().nonnegative(),
      })
      .safeParse(p.data);
    if (
      !s.success ||
      !validZone(s.data.timezone) ||
      !validCurrency(s.data.currency) ||
      s.data.guests !== s.data.adults + s.data.children
    )
      return new Response("Invalid event", { status: 400 });
    const id = crypto.randomUUID(),
      wid = crypto.randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(workspace).values({ id: wid, name: s.data.name });
      await tx
        .insert(member)
        .values({ workspaceId: wid, userId: session.user.id, role: "owner" });
      await tx.insert(event).values({ id, workspaceId: wid, ...s.data });
    });
    return NextResponse.json({ id });
  }
  const a = await access(p.eventId);
  if (!a) return new Response("Forbidden", { status: 403 });
  if (p.action === "logExport") {
    const v = z
      .object({
        document: z.string().max(80),
        format: z.enum(["CSV", "ICS", "PDF"]),
      })
      .safeParse(p.data);
    if (!v.success) return new Response("Invalid export", { status: 400 });
    const { exportDetail } = await import("@/lib/schema");
    await db
      .insert(exportDetail)
      .values({ id: crypto.randomUUID(), eventId: a.event.id, ...v.data });
    return NextResponse.json({ ok: true });
  }
  if (a.role === "reader") return new Response("Forbidden", { status: 403 });
  if (p.action === "createWedding") {
    if (a.role !== "owner") return new Response("Forbidden", { status: 403 });
    const s = z
      .object({
        name: z.string().min(1).max(120),
        date: z.string().regex(/^\d{4}-\d\d-\d\d$/),
        timezone: z.string().min(1),
        venue: z.string(),
        currency: z.string().length(3),
        guests: z.number().int().nonnegative(),
        adults: z.number().int().nonnegative(),
        children: z.number().int().nonnegative(),
        budget: z.number().int().nonnegative(),
      })
      .safeParse(p.data);
    if (
      !s.success ||
      !validZone(s.data.timezone) ||
      !validCurrency(s.data.currency) ||
      s.data.guests !== s.data.adults + s.data.children
    )
      return new Response("Invalid wedding", { status: 400 });
    const id = crypto.randomUUID();
    await db
      .insert(event)
      .values({ id, workspaceId: a.workspace.id, ...s.data });
    return NextResponse.json({ id });
  }
  if (p.action === "deleteEvent") {
    if (a.role !== "owner" || p.data.confirm !== a.event.name)
      return new Response("Forbidden", { status: 403 });
    await db.delete(event).where(eq(event.id, a.event.id));
    return NextResponse.json({ ok: true });
  }
  if (p.action === "archive") {
    if (a.role !== "owner" || typeof p.data.archived !== "boolean")
      return new Response("Forbidden", { status: 403 });
    await db
      .update(event)
      .set({ archived: p.data.archived })
      .where(eq(event.id, a.event.id));
    await audit(
      a.event.id,
      p.data.archived ? "Wedding archived" : "Wedding restored",
    );
    return NextResponse.json({ ok: true });
  }
  if (p.action === "restoreSchedule") {
    if (!p.id) return new Response("Missing schedule history", { status: 400 });
    const result = await db
      .transaction(async (tx) => {
        const [history] = await tx
          .select()
          .from(record)
          .where(and(scoped(a.event.id, p.id!), eq(record.kind, "audit")))
          .for("update");
        if (!history || !Array.isArray(history.data.changes)) return false;
        const undone = !!history.data.undone;
        const changes = history.data.changes as {
          id: string;
          from: string;
          to: string;
        }[];
        for (const change of changes) {
          const [activity] = await tx
            .select()
            .from(record)
            .where(
              and(scoped(a.event.id, change.id), eq(record.kind, "activity")),
            )
            .for("update");
          if (
            !activity ||
            activity.data.start !== (undone ? change.from : change.to)
          )
            throw Error("Activity changed since this schedule operation");
          const data = {
            ...activity.data,
            start: undone ? change.to : change.from,
          };
          await tx
            .update(record)
            .set({ data })
            .where(scoped(a.event.id, activity.id));
          await project(tx, { ...activity, data });
        }
        await tx
          .update(record)
          .set({ data: { ...history.data, undone: !undone } })
          .where(scoped(a.event.id, history.id));
        await tx
          .insert(record)
          .values({
            id: crypto.randomUUID(),
            eventId: a.event.id,
            kind: "audit",
            data: {
              name: undone
                ? "Schedule changes redone"
                : "Schedule changes undone",
            },
          });
        return true;
      })
      .catch(() => false);
    return result
      ? NextResponse.json({ ok: true })
      : new Response(
          "Schedule history is unavailable or activities have changed",
          { status: 409 },
        );
  }
  if (p.action === "applySchedule") {
    const { proposeSchedule, dependencyEdges } = await import("@/lib/engine");
    const current = (await records(a.event.id)).filter(
      (r) => r.kind === "activity",
    );
    const activities = current.map(
      (r) => ({ ...r.data, id: r.id }) as import("@/lib/engine").Activity,
    );
    try {
      const plan = proposeSchedule(activities, dependencyEdges(activities));
      if (plan.blocked.length)
        return new Response("Locked activities prevent rescheduling", {
          status: 409,
        });
      if (p.data.fingerprint !== JSON.stringify(plan.changes))
        return new Response("Schedule changed. Review the preview again.", {
          status: 409,
        });
      await db.transaction(async (tx) => {
        for (const change of plan.changes) {
          const old = current.find((r) => r.id === change.id)!;
          await tx
            .update(record)
            .set({ data: { ...old.data, start: change.to } })
            .where(scoped(a.event.id, change.id));
          await project(tx, {
            ...old,
            data: { ...old.data, start: change.to },
          });
        }
        await tx
          .insert(record)
          .values({
            id: crypto.randomUUID(),
            eventId: a.event.id,
            kind: "audit",
            data: { name: "Schedule changes applied", changes: plan.changes },
          });
      });
      return NextResponse.json({ ok: true });
    } catch {
      return new Response("Invalid dependency graph", { status: 400 });
    }
  }
  if (p.action === "invite") {
    if (a.role !== "owner") return new Response("Forbidden", { status: 403 });
    const v = z
      .object({
        email: z.email(),
        role: z.enum(["collaborator", "coordinator", "reader"]),
      })
      .safeParse(p.data);
    if (!v.success) return new Response("Invalid invitation", { status: 400 });
    const [target] = await db
      .select()
      .from(user)
      .where(eq(user.email, v.data.email));
    if (!target)
      return new Response("The recipient must register an account first.", {
        status: 404,
      });
    const existing = await db
      .select()
      .from(collaborator)
      .where(eq(collaborator.eventId, a.event.id));
    if (existing.some((c) => c.userId === target.id))
      return new Response("Already invited", { status: 409 });
    await db
      .insert(collaborator)
      .values({
        id: crypto.randomUUID(),
        eventId: a.event.id,
        userId: target.id,
        role: v.data.role,
      });
    await audit(a.event.id, "Event access granted");
    return NextResponse.json({ ok: true });
  }
  if (p.action === "workspaceSettings") {
    const v = z
      .object({ name: z.string().trim().min(1).max(120) })
      .safeParse(p.data);
    if (a.role !== "owner" || !v.success)
      return new Response("Forbidden or invalid workspace name", {
        status: 403,
      });
    await db
      .update(workspace)
      .set(v.data)
      .where(eq(workspace.id, a.workspace.id));
    await audit(a.event.id, "Workspace settings updated");
    return NextResponse.json({ ok: true });
  }
  if (p.action === "settings") {
    const s = z
      .object({
        name: z.string().min(1).max(120),
        venue: z.string(),
        date: z.string().regex(/^\d{4}-\d\d-\d\d$/),
        timezone: z.string(),
        budget: z.number().int().nonnegative(),
        currency: z.string().length(3),
        guests: z.number().int().nonnegative(),
        adults: z.number().int().nonnegative(),
        children: z.number().int().nonnegative(),
      })
      .safeParse(p.data);
    if (
      !s.success ||
      !validZone(s.data.timezone) ||
      !validCurrency(s.data.currency) ||
      s.data.guests !== s.data.adults + s.data.children
    )
      return new Response("Invalid settings", { status: 400 });
    await db.update(event).set(s.data).where(eq(event.id, a.event.id));
    await audit(a.event.id, "Event settings updated");
    return NextResponse.json({ ok: true });
  }
  if (p.action === "delete" && p.id) {
    await db.delete(record).where(scoped(a.event.id, p.id));
    await audit(a.event.id, "Record removed");
    return NextResponse.json({ ok: true });
  }
  if (p.action === "save" && p.kind) {
    if (p.kind !== "quote") {
      const schema = recordSchemas[p.kind];
      const validated = schema.safeParse(p.data);
      if (!validated.success)
        return new Response("Invalid " + p.kind + " fields", { status: 400 });
    }
    if (p.kind === "quote") {
      const { calculate } = await import("@/lib/engine");
      const line = z.object({
        id: z.string(),
        name: z.string(),
        unit: z.enum([
          "fixed",
          "guest",
          "adult",
          "child",
          "hour",
          "item",
          "table",
          "percent",
          "minimum",
          "tier",
          "discount",
        ]),
        amount: z.number().int().nonnegative(),
        quantity: z.number().int().nonnegative().optional(),
        rounding: z.enum(["half-up", "up", "down"]).optional(),
        bases: z.array(z.string()).optional(),
        unknown: z.boolean().optional(),
        optional: z.boolean().optional(),
        selected: z.boolean().optional(),
        refundable: z.boolean().optional(),
        tiers: z
          .array(
            z.object({
              upTo: z.number().int(),
              amount: z.number().int().nonnegative(),
            }),
          )
          .optional(),
      });
      const parsedLines = z.array(line).min(1).safeParse(p.data.lines);
      if (!parsedLines.success)
        return new Response("Invalid quote components", { status: 400 });
      try {
        const assumptions = {
          guests: a.event.guests,
          adults: a.event.adults,
          children: a.event.children,
          hours: 5,
        };
        const result = calculate(parsedLines.data, assumptions);
        if (p.data.status === "Accepted") {
          if (result.unknown.length)
            return new Response("Resolve unknown charges before accepting", {
              status: 400,
            });
          p.data.acceptedSnapshot = { ...result, assumptions };
        } else delete p.data.acceptedSnapshot;
      } catch {
        return new Response("Invalid pricing dependencies", { status: 400 });
      }
    }
    if (
      typeof p.data.name !== "string" ||
      !p.data.name.trim() ||
      JSON.stringify(p.data).length > 50000
    )
      return new Response("Invalid record", { status: 400 });
    const saved = await db.transaction(async (tx) => {
      const id = p.id ?? crypto.randomUUID();
      if (p.id) {
        const [old] = await tx
          .select()
          .from(record)
          .where(and(scoped(a.event.id, id), eq(record.kind, p.kind!)))
          .for("update");
        if (!old) return false;
        if (p.kind === "quote")
          await tx
            .insert(record)
            .values({
              id: crypto.randomUUID(),
              eventId: a.event.id,
              kind: "quoteRevision",
              data: { ...old.data, quoteId: id },
            });
        await tx
          .update(record)
          .set({ data: p.data })
          .where(scoped(a.event.id, id));
      } else
        await tx
          .insert(record)
          .values({ id, eventId: a.event.id, kind: p.kind!, data: p.data });
      await project(
        tx,
        { id, eventId: a.event.id, kind: p.kind!, data: p.data },
        !!p.id,
      );
      return true;
    });
    if (!saved) return new Response("Not found", { status: 404 });
    await audit(a.event.id, p.kind + " saved");
    return NextResponse.json({ ok: true });
  }
  return new Response("Invalid request", { status: 400 });
}
