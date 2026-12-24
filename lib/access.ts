import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "./auth";
import { db } from "./db";
import {
  auditDetail,
  collaborator,
  event,
  member,
  record,
  workspace,
} from "./schema";
export async function identity() {
  return auth.api.getSession({ headers: await headers() });
}
export async function access(eventId?: string) {
  const session = await identity();
  if (!session) return null;
  const rows = await db
    .select({ event, workspace, role: member.role })
    .from(member)
    .innerJoin(workspace, eq(member.workspaceId, workspace.id))
    .innerJoin(event, eq(event.workspaceId, workspace.id))
    .where(eq(member.userId, session.user.id));
  const shared = await db
    .select({ event, workspace, role: collaborator.role })
    .from(collaborator)
    .innerJoin(event, eq(collaborator.eventId, event.id))
    .innerJoin(workspace, eq(event.workspaceId, workspace.id))
    .where(eq(collaborator.userId, session.user.id));
  const all = [
    ...rows,
    ...shared.filter((s) => !rows.some((r) => r.event.id === s.event.id)),
  ];
  const selected = eventId ? all.find((r) => r.event.id === eventId) : all[0];
  return selected
    ? { ...selected, user: session.user, events: all.map((r) => r.event) }
    : null;
}
export async function records(id: string) {
  const { hydrate } = await import("./projection");
  return hydrate(await db.select().from(record).where(eq(record.eventId, id)));
}
export async function audit(id: string, message: string) {
  const actor = await identity();
  const rid = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx
      .insert(record)
      .values({ id: rid, eventId: id, kind: "audit", data: { name: message } });
    await tx.insert(auditDetail).values({
      recordId: rid,
      action: message,
      actorId: actor?.user.id ?? null,
    });
  });
}
export const scoped = (id: string, rid: string) =>
  and(eq(record.eventId, id), eq(record.id, rid));
