import { access, audit } from "@/lib/access";
import { db } from "@/lib/db";
import { attachment, record } from "@/lib/schema";
import { and, eq } from "drizzle-orm";
type Context = { params: Promise<{ id: string }> };
async function find(id: string, eventId: string) {
  return (
    await db
      .select({ file: attachment })
      .from(attachment)
      .innerJoin(record, eq(attachment.recordId, record.id))
      .where(and(eq(attachment.id, id), eq(record.eventId, eventId)))
  )[0]?.file;
}
export async function GET(req: Request, { params }: Context) {
  const a = await access(
    new URL(req.url).searchParams.get("event") ?? undefined,
  );
  if (!a) return new Response("Unauthorized", { status: 401 });
  const file = await find((await params).id, a.event.id);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.content), {
    headers: {
      "Content-Type": file.mime,
      "Content-Disposition":
        "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function DELETE(req: Request, { params }: Context) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const a = await access(
    new URL(req.url).searchParams.get("event") ?? undefined,
  );
  if (!a || a.role === "reader")
    return new Response("Forbidden", { status: 403 });
  const file = await find((await params).id, a.event.id);
  if (!file) return new Response("Not found", { status: 404 });
  await db.delete(attachment).where(eq(attachment.id, file.id));
  await audit(a.event.id, "Attachment removed");
  return Response.json({ ok: true });
}
