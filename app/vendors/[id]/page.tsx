import { access, records } from "@/lib/access";
import { notFound } from "next/navigation";
import Workspace from "../../workspace";
export const dynamic = "force-dynamic";
export default async function VendorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  const a = await access((await searchParams).event);
  if (!a) notFound();
  const id = (await params).id;
  const data = await records(a.event.id);
  if (!data.some((r) => r.id === id && r.kind === "vendor")) notFound();
  return (
    <Workspace
      section="Vendor detail"
      detailId={id}
      initial={{
        event: a.event,
        events: a.events,
        workspace: a.workspace.name,
        demo: a.workspace.demo,
        user: a.user.name,
        role: a.role,
        records: data,
      }}
    />
  );
}
