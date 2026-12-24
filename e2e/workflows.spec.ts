import { expect, test } from "@playwright/test";
test("persist quotes, schedules and attachments in an isolated wedding", async ({
  request,
  baseURL,
}) => {
  const origin = baseURL ?? "http://localhost:3100";
  const post = (
    action: string,
    eventId: string,
    data: Record<string, unknown>,
    kind?: string,
    id?: string,
  ) =>
    request.post("/api/workspace", {
      headers: { origin },
      data: { action, eventId, data, kind, id },
    });
  const created = await post("createWedding", "demo-wedding", {
    name: "Workflow test wedding",
    date: "2028-06-10",
    timezone: "America/New_York",
    venue: "Test venue",
    currency: "USD",
    guests: 100,
    adults: 90,
    children: 10,
    budget: 5000000,
  });
  expect(created.ok()).toBeTruthy();
  const { id } = await created.json();
  try {
    const quote = {
      name: "Test catering",
      category: "Catering",
      vendor: "Test vendor",
      status: "Pending",
      lines: [
        { id: "food", name: "Food", unit: "guest", amount: 8000 },
        {
          id: "service",
          name: "Service",
          unit: "percent",
          amount: 2000,
          bases: ["food"],
        },
        {
          id: "tax",
          name: "Tax",
          unit: "percent",
          amount: 800,
          bases: ["food", "service"],
        },
        { id: "rent", name: "Rentals", unit: "fixed", amount: 40000 },
      ],
    };
    expect((await post("save", id, quote, "quote")).ok()).toBeTruthy();
    let rows = await (await request.get("/api/workspace?event=" + id)).json();
    const q = rows.find((r: { kind: string }) => r.kind === "quote");
    expect(q.data.lines).toHaveLength(4);
    expect(
      (
        await post("save", id, { ...quote, status: "Accepted" }, "quote", q.id)
      ).ok(),
    ).toBeTruthy();
    const file = await request.post("/api/attachments", {
      headers: { origin },
      multipart: {
        event: id,
        record: q.id,
        file: {
          name: "quote.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.4 test"),
        },
      },
    });
    expect(file.ok()).toBeTruthy();
    const { id: attachmentId } = await file.json();
    expect(
      (
        await request.get("/api/attachments/" + attachmentId + "?event=" + id)
      ).ok(),
    ).toBeTruthy();
    expect(
      (
        await request.get(
          "/api/attachments/" + attachmentId + "?event=demo-wedding",
        )
      ).status(),
    ).toBe(404);
    expect(
      (
        await post(
          "save",
          id,
          { name: "First", start: "2028-06-10T10:00:00Z", minutes: 60 },
          "activity",
        )
      ).ok(),
    ).toBeTruthy();
    rows = await (await request.get("/api/workspace?event=" + id)).json();
    const first = rows.find((r: { kind: string }) => r.kind === "activity");
    expect(
      (
        await post(
          "save",
          id,
          {
            name: "Second",
            start: "2028-06-10T10:30:00Z",
            minutes: 30,
            predecessors: [first.id],
          },
          "activity",
        )
      ).ok(),
    ).toBeTruthy();
    rows = await (await request.get("/api/workspace?event=" + id)).json();
    expect(
      rows.some((r: { kind: string }) => r.kind === "quoteRevision"),
    ).toBeTruthy();
    expect(
      (
        await post("save", "missing-event", { name: "Forbidden" }, "task")
      ).status(),
    ).toBe(403);
  } finally {
    expect(
      (
        await post("deleteEvent", id, { confirm: "Workflow test wedding" })
      ).ok(),
    ).toBeTruthy();
  }
});
