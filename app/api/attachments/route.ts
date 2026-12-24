import { access, audit, scoped } from "@/lib/access";
import { db } from "@/lib/db";
import { attachment, record } from "@/lib/schema";
import { eq } from "drizzle-orm";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const a = await access(url.searchParams.get("event") ?? undefined);
  if (!a) return new Response("Unauthorized", { status: 401 });
  const id = url.searchParams.get("record");
  if (!id) return new Response("Missing record", { status: 400 });
  const [r] = await db
    .select({ id: record.id })
    .from(record)
    .where(scoped(a.event.id, id));
  if (!r) return new Response("Not found", { status: 404 });
  const files = await db
    .select({ id: attachment.id, name: attachment.name, mime: attachment.mime })
    .from(attachment)
    .where(eq(attachment.recordId, id));
  return Response.json(files, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 5_300_000)
    return new Response("File too large", { status: 413 });
  const form = await req.formData();
  const a = await access(String(form.get("event")));
  if (!a || a.role === "reader")
    return new Response("Forbidden", { status: 403 });
  const id = String(form.get("record"));
  const [r] = await db.select().from(record).where(scoped(a.event.id, id));
  if (!r || !["vendor", "quote", "contract"].includes(r.kind))
    return new Response("Not found", { status: 404 });
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 5_000_000 || file.size === 0)
    return new Response("Invalid file size", { status: 400 });
  const content = Buffer.from(await file.arrayBuffer());
  const mime =
    content.subarray(0, 5).toString() === "%PDF-"
      ? "application/pdf"
      : content
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "image/png"
        : content[0] === 255 && content[1] === 216 && content[2] === 255
          ? "image/jpeg"
          : null;
  if (!mime || mime !== file.type)
    return new Response("Only PDF, PNG and JPEG files are supported", {
      status: 400,
    });
  const aid = crypto.randomUUID();
  await db
    .insert(attachment)
    .values({
      id: aid,
      recordId: id,
      name: file.name.slice(0, 180).replace(/[\r\n]/g, ""),
      mime,
      content,
    });
  await audit(a.event.id, "Attachment added");
  return Response.json({ id: aid });
}
