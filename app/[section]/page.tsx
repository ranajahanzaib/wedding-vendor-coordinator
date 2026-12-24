import { access, records } from "@/lib/access";
import { notFound } from "next/navigation";
import Workspace from "../workspace";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  const { section } = await params;
  const { event } = await searchParams;
  const names = [
    "Vendors",
    "Quotes",
    "Comparison",
    "Simulator",
    "Budget",
    "Payments",
    "Timeline",
    "Conflicts",
    "Coordination",
    "Documents",
    "Activity",
    "Settings",
    "Account",
  ];
  const name = names.find((n) => n.toLowerCase() === section);
  if (!name) notFound();
  const a = await access(event);
  return (
    <Workspace
      initial={
        a
          ? {
              event: a.event,
              events: a.events,
              workspace: a.workspace.name,
              demo: a.workspace.demo,
              user: a.user.name,
              role: a.role,
              records: await records(a.event.id),
            }
          : null
      }
      section={name}
    />
  );
}
