import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import type { Activity, Line } from "./engine";
import {
  activityDependency,
  activityDetail,
  budgetCategory,
  category,
  contractDetail,
  eventLocation,
  financialEntry,
  lineBase,
  quoteDetail,
  quoteLine,
  quoteVersion,
  record,
  resource,
  resourceAssignment,
  scenarioDetail,
  taskDetail,
  vendorContact,
  vendorDetail,
} from "./schema";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Connection = typeof db | Tx;
type RecordRow = typeof record.$inferSelect;
const text = (v: unknown) => (typeof v === "string" ? v : null);
const number = (v: unknown, fallback = 0) =>
  Number.isSafeInteger(v) ? Number(v) : fallback;
/** Materialize typed relational records. Call inside the same transaction as the envelope write. */
export async function project(
  c: Connection,
  r: Pick<RecordRow, "id" | "eventId" | "kind" | "data">,
  replace = false,
) {
  const d = r.data;
  if (r.kind === "vendor") {
    let categoryId: string | null = null;
    const name = text(d.category);
    if (name) {
      const id = r.eventId + ":" + name;
      await c
        .insert(category)
        .values({ id, eventId: r.eventId, name })
        .onConflictDoNothing();
      categoryId = id;
    }
    await c
      .insert(vendorDetail)
      .values({
        recordId: r.id,
        categoryId,
        name: String(d.name),
        status: text(d.status),
        website: text(d.website),
        address: text(d.address),
      })
      .onConflictDoUpdate({
        target: vendorDetail.recordId,
        set: {
          categoryId,
          name: String(d.name),
          status: text(d.status),
          website: text(d.website),
          address: text(d.address),
        },
      });
    await c
      .insert(vendorContact)
      .values({
        recordId: r.id,
        person: text(d.contact),
        email: text(d.email),
        phone: text(d.phone),
      })
      .onConflictDoUpdate({
        target: vendorContact.recordId,
        set: {
          person: text(d.contact),
          email: text(d.email),
          phone: text(d.phone),
        },
      });
  }
  if (r.kind === "quote") {
    const candidates = await c
      .select({ id: vendorDetail.recordId, name: vendorDetail.name })
      .from(vendorDetail)
      .innerJoin(record, eq(record.id, vendorDetail.recordId))
      .where(eq(record.eventId, r.eventId));
    const vendorId = candidates.find((v) => v.name === d.vendor)?.id ?? null;
    await c
      .insert(quoteDetail)
      .values({
        recordId: r.id,
        vendorId,
        category: text(d.category),
        status: text(d.status),
      })
      .onConflictDoUpdate({
        target: quoteDetail.recordId,
        set: { vendorId, category: text(d.category), status: text(d.status) },
      });
    const versions = await c
      .select()
      .from(quoteVersion)
      .where(eq(quoteVersion.quoteId, r.id))
      .orderBy(desc(quoteVersion.version));
    if (!versions.length || replace) {
      const id = crypto.randomUUID();
      await c
        .insert(quoteVersion)
        .values({
          id,
          quoteId: r.id,
          version: (versions[0]?.version ?? 0) + 1,
        });
      const lines = Array.isArray(d.lines) ? (d.lines as Line[]) : [];
      for (const [position, l] of lines.entries()) {
        await c
          .insert(quoteLine)
          .values({
            versionId: id,
            lineId: l.id,
            position,
            name: l.name,
            unit: l.unit,
            amount: l.amount,
            quantity: l.quantity,
            optional: l.optional,
            selected: l.selected,
            unknown: l.unknown,
            refundable: l.refundable,
            rounding: l.rounding,
            tiers: l.tiers,
          });
        for (const baseId of l.bases ?? [])
          await c
            .insert(lineBase)
            .values({ versionId: id, lineId: l.id, baseId });
      }
    }
  }
  if (r.kind === "activity") {
    await c
      .insert(activityDetail)
      .values({
        recordId: r.id,
        start: String(d.start),
        minutes: number(d.minutes),
        vendor: text(d.vendor),
        location: text(d.location),
        locked: !!d.locked,
      })
      .onConflictDoUpdate({
        target: activityDetail.recordId,
        set: {
          start: String(d.start),
          minutes: number(d.minutes),
          vendor: text(d.vendor),
          location: text(d.location),
          locked: !!d.locked,
        },
      });
    if (text(d.location)) {
      const name = String(d.location);
      await c
        .insert(eventLocation)
        .values({
          id: r.eventId + ":location:" + name,
          eventId: r.eventId,
          name,
        })
        .onConflictDoNothing();
    }
    await c
      .delete(resourceAssignment)
      .where(eq(resourceAssignment.activityId, r.id));
    for (const name of (d.resources as string[] | undefined) ?? []) {
      const id = r.eventId + ":resource:" + name;
      await c
        .insert(resource)
        .values({ id, eventId: r.eventId, name })
        .onConflictDoNothing();
      await c
        .insert(resourceAssignment)
        .values({ activityId: r.id, resourceId: id })
        .onConflictDoNothing();
    }
    await c
      .delete(activityDependency)
      .where(eq(activityDependency.activityId, r.id));
    const deps =
      (d.dependencies as Activity["dependencies"]) ??
      ((d.predecessors as string[] | undefined) ?? []).map((from) => ({
        from,
        type: "FS" as const,
        lag: 0,
      }));
    for (const dep of deps) {
      const [target] = await c
        .select({ id: activityDetail.recordId })
        .from(activityDetail)
        .innerJoin(record, eq(record.id, activityDetail.recordId))
        .where(and(eq(record.id, dep.from), eq(record.eventId, r.eventId)));
      if (target)
        await c
          .insert(activityDependency)
          .values({
            activityId: r.id,
            predecessorId: dep.from,
            type: dep.type,
            lag: dep.lag,
          });
    }
  }
  if (r.kind === "payment" || r.kind === "expense") {
    const values = {
      amount: number(d.amount),
      status: text(d.status),
      dueDate: text(d.date),
      category: text(d.category),
    };
    await c
      .insert(financialEntry)
      .values({ recordId: r.id, ...values })
      .onConflictDoUpdate({ target: financialEntry.recordId, set: values });
  }
  if (r.kind === "task" || r.kind === "contract") {
    const vendors = await c
      .select({ id: vendorDetail.recordId, name: vendorDetail.name })
      .from(vendorDetail)
      .innerJoin(record, eq(record.id, vendorDetail.recordId))
      .where(eq(record.eventId, r.eventId));
    const vendorId = vendors.find((v) => v.name === d.vendor)?.id ?? null;
    if (r.kind === "task") {
      const values = {
        status: text(d.status),
        responsible: text(d.responsible),
        dueDate: text(d.date),
        vendorId,
      };
      await c
        .insert(taskDetail)
        .values({ recordId: r.id, ...values })
        .onConflictDoUpdate({ target: taskDetail.recordId, set: values });
    } else {
      const [q] =
        typeof d.quoteId === "string"
          ? await c
              .select({ id: quoteDetail.recordId })
              .from(quoteDetail)
              .innerJoin(record, eq(record.id, quoteDetail.recordId))
              .where(
                and(
                  eq(record.eventId, r.eventId),
                  eq(quoteDetail.recordId, d.quoteId),
                ),
              )
          : [];
      const values = {
        vendorId,
        quoteId: q?.id ?? null,
        amount: typeof d.amount === "number" ? d.amount : null,
        status: text(d.status),
        signedDate: text(d.date),
      };
      await c
        .insert(contractDetail)
        .values({ recordId: r.id, ...values })
        .onConflictDoUpdate({ target: contractDetail.recordId, set: values });
    }
  }
  if (r.kind === "allocation") {
    const values = {
      allocation: number(d.amount),
      contingency: !!d.contingency,
    };
    await c
      .insert(budgetCategory)
      .values({ recordId: r.id, ...values })
      .onConflictDoUpdate({ target: budgetCategory.recordId, set: values });
  }
  if (r.kind === "scenario") {
    const values = {
      adults: number(d.adults),
      children: number(d.children),
      hours: number(d.hours),
    };
    await c
      .insert(scenarioDetail)
      .values({ recordId: r.id, ...values })
      .onConflictDoUpdate({ target: scenarioDetail.recordId, set: values });
  }
}
export async function hydrate(rows: RecordRow[]): Promise<RecordRow[]> {
  // Load only the selected event's projections.
  if (!rows.length) return rows;
  const eventId = rows[0].eventId;
  const [vendors, quotes, activities, finances, scenarios] = await Promise.all([
    db
      .select({ detail: vendorDetail, contact: vendorContact, category })
      .from(vendorDetail)
      .innerJoin(record, eq(record.id, vendorDetail.recordId))
      .leftJoin(
        vendorContact,
        eq(vendorContact.recordId, vendorDetail.recordId),
      )
      .leftJoin(category, eq(category.id, vendorDetail.categoryId))
      .where(eq(record.eventId, eventId)),
    db
      .select({ detail: quoteDetail, version: quoteVersion })
      .from(quoteDetail)
      .innerJoin(record, eq(record.id, quoteDetail.recordId))
      .leftJoin(quoteVersion, eq(quoteVersion.quoteId, quoteDetail.recordId))
      .where(eq(record.eventId, eventId))
      .orderBy(desc(quoteVersion.version)),
    db
      .select({ detail: activityDetail, dep: activityDependency })
      .from(activityDetail)
      .innerJoin(record, eq(record.id, activityDetail.recordId))
      .leftJoin(
        activityDependency,
        eq(activityDependency.activityId, activityDetail.recordId),
      )
      .where(eq(record.eventId, eventId)),
    db
      .select({ detail: financialEntry })
      .from(financialEntry)
      .innerJoin(record, eq(record.id, financialEntry.recordId))
      .where(eq(record.eventId, eventId)),
    db
      .select({ detail: scenarioDetail })
      .from(scenarioDetail)
      .innerJoin(record, eq(record.id, scenarioDetail.recordId))
      .where(eq(record.eventId, eventId)),
  ]);
  const versionIds = quotes.flatMap((q) => (q.version ? [q.version.id] : []));
  const { inArray } = await import("drizzle-orm");
  const [lines, bases] = versionIds.length
    ? await Promise.all([
        db
          .select()
          .from(quoteLine)
          .where(inArray(quoteLine.versionId, versionIds))
          .orderBy(quoteLine.position),
        db
          .select()
          .from(lineBase)
          .where(inArray(lineBase.versionId, versionIds)),
      ])
    : [[], []];
  return rows.map((r) => {
    const data = { ...r.data };
    const v = vendors.find((x) => x.detail.recordId === r.id);
    if (v) {
      Object.assign(data, {
        name: v.detail.name,
        status: v.detail.status,
        website: v.detail.website,
        address: v.detail.address,
        category: v.category?.name,
        contact: v.contact?.person,
        email: v.contact?.email,
        phone: v.contact?.phone,
      });
    }
    const q = quotes.find((x) => x.detail.recordId === r.id);
    if (q?.version) {
      Object.assign(data, {
        category: q.detail.category,
        status: q.detail.status,
        lines: lines
          .filter((l) => l.versionId === q.version!.id)
          .map((l) => ({
            id: l.lineId,
            name: l.name,
            unit: l.unit,
            amount: l.amount,
            quantity: l.quantity ?? undefined,
            optional: l.optional ?? undefined,
            selected: l.selected ?? undefined,
            unknown: l.unknown ?? undefined,
            refundable: l.refundable ?? undefined,
            rounding: l.rounding ?? undefined,
            tiers: l.tiers ?? undefined,
            bases: bases
              .filter(
                (b) => b.versionId === l.versionId && b.lineId === l.lineId,
              )
              .map((b) => b.baseId),
          })),
      });
    }
    const a = activities.find((x) => x.detail.recordId === r.id);
    if (a) {
      Object.assign(data, {
        start: a.detail.start,
        minutes: a.detail.minutes,
        vendor: a.detail.vendor,
        location: a.detail.location,
        locked: a.detail.locked,
      });
      const deps = activities
        .filter((x) => x.detail.recordId === r.id && x.dep)
        .map((x) => ({
          from: x.dep!.predecessorId,
          type: x.dep!.type,
          lag: x.dep!.lag,
        }));
      if (deps.length) {
        data.dependencies = deps;
        delete data.predecessors;
      }
    }
    const f = finances.find((x) => x.detail.recordId === r.id);
    if (f)
      Object.assign(data, {
        amount: f.detail.amount,
        status: f.detail.status,
        date: f.detail.dueDate,
        category: f.detail.category,
      });
    const s = scenarios.find((x) => x.detail.recordId === r.id);
    if (s)
      Object.assign(data, {
        adults: s.detail.adults,
        children: s.detail.children,
        hours: s.detail.hours,
      });
    return { ...r, data };
  });
}
