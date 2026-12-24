import { access, identity, records } from "@/lib/access";
import Workspace from "./workspace";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const a = await access((await searchParams).event);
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
      section="Overview"
      signedIn={!!(await identity())}
    />
  );
}
