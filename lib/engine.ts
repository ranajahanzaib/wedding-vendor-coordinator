export type Line = {
  id: string;
  name: string;
  unit:
    | "fixed"
    | "guest"
    | "adult"
    | "child"
    | "hour"
    | "item"
    | "table"
    | "percent"
    | "minimum"
    | "tier"
    | "discount";
  amount: number;
  quantity?: number;
  bases?: string[];
  optional?: boolean;
  selected?: boolean;
  unknown?: boolean;
  refundable?: boolean;
  rounding?: "half-up" | "up" | "down";
  tiers?: { upTo: number; amount: number }[];
};
export type Counts = {
  guests: number;
  adults: number;
  children: number;
  hours: number;
};
export function calculate(lines: Line[], c: Counts) {
  for (const value of Object.values(c))
    if (!Number.isSafeInteger(value) || value < 0)
      throw Error("Invalid pricing assumptions");
  const values = new Map<string, number>();
  const trace: {
    id: string;
    name: string;
    amount: number;
    refundable: boolean;
  }[] = [];
  const unknown: string[] = [];
  for (const l of lines) {
    if (values.has(l.id)) throw Error("Duplicate line ID");
    if (!Number.isSafeInteger(l.amount) || l.amount < 0)
      throw Error("Invalid minor units");
    let n = 0;
    if (l.unknown) {
      unknown.push(l.name);
    } else if (!l.optional || l.selected) {
      const q = l.quantity ?? 1;
      if (!Number.isSafeInteger(q) || q < 0) throw Error("Invalid quantity");
      const base = () =>
        (l.bases ?? []).reduce((s, id) => {
          if (!values.has(id)) throw Error("Invalid or circular dependency");
          return s + (values.get(id) ?? 0);
        }, 0);
      if (l.unit === "percent") {
        const b = base();
        if (b < 0) throw Error("Negative percentage base");
        const product = BigInt(b) * BigInt(l.amount);
        n = Number(
          (product +
            (l.rounding === "up"
              ? 9999n
              : l.rounding === "down"
                ? 0n
                : 5000n)) /
            10000n,
        );
      } else if (l.unit === "discount") {
        n = -l.amount * q;
        if (-n > base()) throw Error("Discount exceeds selected subtotal");
      } else if (l.unit === "minimum") n = Math.max(0, l.amount - base());
      else if (l.unit === "tier") {
        const t = l.tiers?.find((t) => c.guests <= t.upTo);
        if (!t || !Number.isSafeInteger(t.amount)) throw Error("No valid tier");
        n = t.amount;
      } else {
        const count =
          l.unit === "guest"
            ? c.guests
            : l.unit === "adult"
              ? c.adults
              : l.unit === "child"
                ? c.children
                : l.unit === "hour"
                  ? c.hours
                  : 1;
        n = l.amount * count * q;
      }
    }
    if (!Number.isSafeInteger(n) || (n < 0 && l.unit !== "discount"))
      throw Error("Invalid total");
    values.set(l.id, n);
    trace.push({
      id: l.id,
      name: l.name,
      amount: n,
      refundable: !!l.refundable,
    });
  }
  const total = trace
    .filter((t) => !t.refundable)
    .reduce((s, t) => s + t.amount, 0);
  if (!Number.isSafeInteger(total) || total < 0) throw Error("Invalid total");
  return {
    total,
    trace,
    unknown,
    deposit: trace
      .filter((t) => t.refundable)
      .reduce((s, t) => s + t.amount, 0),
  };
}
export type Activity = {
  id: string;
  name: string;
  start: string;
  minutes: number;
  vendor: string;
  location: string;
  locked?: boolean;
  predecessors?: string[];
  dependencies?: { from: string; type: "FS" | "SS" | "FF"; lag: number }[];
  resources?: string[];
  earliest?: string;
  latest?: string;
  setup?: number;
  teardown?: number;
  arrival?: string;
  departure?: string;
  responsible?: string;
  travelBefore?: number;
  coverageMinutes?: number;
  venueOpen?: string;
  venueClose?: string;
  critical?: boolean;
};
export function conflicts(items: Activity[]) {
  const result: {
    activity: string;
    message: string;
    severity: "critical" | "warning" | "recommendation";
    suggestion: string;
  }[] = [];
  const add = (
    activity: string,
    message: string,
    severity: "critical" | "warning" | "recommendation" = "critical",
    suggestion = "Review activity timing and constraints",
  ) => result.push({ activity, message, severity, suggestion });
  const map = new Map(items.map((a) => [a.id, a]));
  const start = (a: Activity) => Date.parse(a.start);
  const end = (a: Activity) => start(a) + a.minutes * 60000;
  const visiting = new Set<string>(),
    done = new Set<string>();
  function visit(a: Activity) {
    if (visiting.has(a.id)) {
      add(
        a.name,
        "Circular dependency",
        "critical",
        "Remove a dependency in the cycle",
      );
      return;
    }
    if (done.has(a.id)) return;
    visiting.add(a.id);
    if (
      !Number.isFinite(start(a)) ||
      !Number.isSafeInteger(a.minutes) ||
      a.minutes < 0
    )
      add(a.name, "Invalid activity time");
    if (a.earliest && start(a) < Date.parse(a.earliest))
      add(a.name, "Starts before allowed time");
    if (a.latest && end(a) > Date.parse(a.latest))
      add(a.name, "Finishes after allowed time");
    if (a.arrival && start(a) - (a.setup ?? 0) * 60000 < Date.parse(a.arrival))
      add(a.name, "Setup begins before vendor arrival");
    if (
      a.departure &&
      end(a) + (a.teardown ?? 0) * 60000 > Date.parse(a.departure)
    )
      add(a.name, "Teardown exceeds vendor availability");
    if (
      a.venueOpen &&
      start(a) - (a.setup ?? 0) * 60000 < Date.parse(a.venueOpen)
    )
      add(a.name, "Setup begins before venue opens");
    if (
      a.venueClose &&
      end(a) + (a.teardown ?? 0) * 60000 > Date.parse(a.venueClose)
    )
      add(a.name, "Teardown exceeds venue closing time");
    if (a.coverageMinutes !== undefined && a.minutes > a.coverageMinutes)
      add(a.name, "Contracted coverage exceeded");
    if (a.critical && !a.responsible)
      add(
        a.name,
        "Critical activity has no responsible person",
        "warning",
        "Assign a responsible person",
      );
    if (!a.arrival || !a.departure)
      add(
        a.name,
        "Vendor availability is unconfirmed",
        "warning",
        "Confirm arrival and departure times",
      );
    for (const dep of a.dependencies ??
      (a.predecessors ?? []).map((from) => ({
        from,
        type: "FS" as const,
        lag: 0,
      }))) {
      const id = dep.from;
      const p = map.get(id);
      if (!p) {
        add(
          a.name,
          "Missing predecessor",
          "critical",
          "Choose an existing activity",
        );
        continue;
      }
      visit(p);
      const required =
        (dep.type === "SS" ? start(p) : end(p)) -
        (dep.type === "FF" ? a.minutes * 60000 : 0) +
        dep.lag * 60000;
      if (required > start(a))
        add(
          a.name,
          "Dependency on " + p.name + " is unsatisfied",
          "critical",
          "Preview dependency corrections",
        );
    }
    visiting.delete(a.id);
    done.add(a.id);
  }
  for (const a of items) visit(a);
  for (const a of items)
    if (a.vendor && a.travelBefore) {
      const previous = items
        .filter(
          (b) => b.id !== a.id && b.vendor === a.vendor && end(b) <= start(a),
        )
        .sort((x, y) => end(y) - end(x))[0];
      if (previous && end(previous) + a.travelBefore * 60000 > start(a))
        add(a.name, "Insufficient transition time after " + previous.name);
    }
  for (let i = 0; i < items.length; i++)
    for (const b of items.slice(i + 1)) {
      const a = items[i];
      if (
        start(a) < end(b) &&
        start(b) < end(a) &&
        ((a.vendor && a.vendor === b.vendor) ||
          (a.location && a.location === b.location) ||
          (a.resources ?? []).some((r) => b.resources?.includes(r)))
      )
        add(
          a.name,
          "Overlaps with " + b.name,
          "critical",
          "Separate the activities or assign another resource",
        );
    }
  return result;
}
export type Dependency = {
  from: string;
  to: string;
  type: "FS" | "SS" | "FF";
  lag: number;
};
export function proposeSchedule(activities: Activity[], edges: Dependency[]) {
  const byId = new Map(activities.map((a) => [a.id, { ...a }]));
  const incoming = new Map(activities.map((a) => [a.id, 0]));
  const outgoing = new Map<string, Dependency[]>();
  for (const edge of edges) {
    if (
      !byId.has(edge.from) ||
      !byId.has(edge.to) ||
      !Number.isSafeInteger(edge.lag)
    )
      throw Error("Invalid dependency");
    incoming.set(edge.to, incoming.get(edge.to)! + 1);
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge]);
  }
  const queue = [...incoming].filter(([, n]) => n === 0).map(([id]) => id);
  const changes: { id: string; from: string; to: string }[] = [];
  const blocked: string[] = [];
  let processed = 0;
  while (queue.length) {
    const id = queue.shift()!;
    const a = byId.get(id)!;
    processed++;
    for (const edge of outgoing.get(id) ?? []) {
      const b = byId.get(edge.to)!;
      const required =
        Date.parse(a.start) +
        (edge.type === "SS" ? 0 : a.minutes * 60000) -
        (edge.type === "FF" ? b.minutes * 60000 : 0) +
        edge.lag * 60000;
      if (!Number.isFinite(required) || !Number.isFinite(Date.parse(b.start)))
        throw Error("Invalid activity time");
      if (Date.parse(b.start) < required) {
        if (b.locked) blocked.push(b.name);
        else {
          const next = new Date(required).toISOString();
          changes.push({ id: b.id, from: b.start, to: next });
          b.start = next;
        }
      }
      incoming.set(b.id, incoming.get(b.id)! - 1);
      if (incoming.get(b.id) === 0) queue.push(b.id);
    }
  }
  if (processed !== activities.length) throw Error("Circular dependency");
  return { changes, blocked, activities: [...byId.values()] };
}

export function dependencyEdges(activities: Activity[]): Dependency[] {
  return activities.flatMap((a) =>
    (
      a.dependencies ??
      (a.predecessors ?? []).map((from) => ({
        from,
        type: "FS" as const,
        lag: 0,
      }))
    ).map((d) => ({ ...d, to: a.id })),
  );
}
