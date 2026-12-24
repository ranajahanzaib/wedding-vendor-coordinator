import { describe, expect, it } from "vitest";
import {
  calculate,
  conflicts,
  proposeSchedule,
  type Activity,
  type Line,
} from "../lib/engine";
import { formatMinor, minorUnits } from "../lib/money";
import { instantMillis, localInstant } from "../lib/time";
const counts = { guests: 100, adults: 90, children: 10, hours: 5 };
describe("quote normalization", () => {
  it("calculates explicit service and tax bases in minor units", () => {
    const lines: Line[] = [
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
      { id: "rent", name: "Rent", unit: "fixed", amount: 40000 },
    ];
    const result = calculate(lines, counts);
    expect(result.total).toBe(1076800);
    expect(result.trace.map((t) => t.amount)).toEqual([
      800000, 160000, 76800, 40000,
    ]);
  });
  it("handles minimums, optional charges, unknowns and deposits", () => {
    const r = calculate(
      [
        { id: "base", name: "Base", unit: "adult", amount: 100 },
        {
          id: "min",
          name: "Minimum",
          unit: "minimum",
          amount: 10000,
          bases: ["base"],
        },
        {
          id: "extra",
          name: "Extra",
          unit: "fixed",
          amount: 500,
          optional: true,
        },
        {
          id: "unknown",
          name: "Travel",
          unit: "fixed",
          amount: 0,
          unknown: true,
        },
        {
          id: "deposit",
          name: "Security",
          unit: "fixed",
          amount: 1000,
          refundable: true,
        },
      ],
      counts,
    );
    expect(r.total).toBe(10000);
    expect(r.deposit).toBe(1000);
    expect(r.unknown).toEqual(["Travel"]);
  });
  it("rejects circular or forward dependencies and fractional money", () => {
    expect(() =>
      calculate(
        [{ id: "a", name: "A", unit: "percent", amount: 100, bases: ["a"] }],
        counts,
      ),
    ).toThrow();
    expect(() =>
      calculate([{ id: "a", name: "A", unit: "fixed", amount: 1.1 }], counts),
    ).toThrow();
  });
  it("rounds percentages in minor units and selects tiers", () => {
    expect(
      calculate(
        [
          { id: "a", name: "A", unit: "fixed", amount: 101 },
          { id: "b", name: "Fee", unit: "percent", amount: 5000, bases: ["a"] },
          {
            id: "c",
            name: "Tier",
            unit: "tier",
            amount: 0,
            tiers: [{ upTo: 120, amount: 2000 }],
          },
        ],
        counts,
      ).total,
    ).toBe(2152);
  });
});
const a = (
  id: string,
  start: string,
  predecessors: string[] = [],
): Activity => ({
  id,
  name: id,
  start,
  minutes: 60,
  vendor: "V",
  location: "L",
  arrival: "2020-01-01T00:00:00Z",
  departure: "2030-01-01T00:00:00Z",
  predecessors,
});
describe("schedule validation", () => {
  it("detects overlaps and unsatisfied dependencies", () => {
    expect(
      conflicts([
        a("A", "2027-01-01T10:00:00Z"),
        a("B", "2027-01-01T10:30:00Z", ["A"]),
      ]).length,
    ).toBe(2);
  });
  it("detects cycles and missing predecessors", () => {
    const f = conflicts([
      a("A", "2027-01-01T10:00:00Z", ["B", "missing"]),
      a("B", "2027-01-01T11:00:00Z", ["A"]),
    ]);
    expect(f.some((x) => x.message === "Circular dependency")).toBe(true);
    expect(f.some((x) => x.message === "Missing predecessor")).toBe(true);
  });
  it("compares absolute instants across timezone offsets", () => {
    expect(
      conflicts([
        a("A", "2027-11-07T01:30:00-04:00"),
        a("B", "2027-11-07T01:30:00-05:00"),
      ]),
    ).toEqual([]);
  });
});
describe("schedule propagation", () => {
  it("propagates a chain and preserves locked activities", () => {
    const activities = [
      a("A", "2027-01-01T10:00:00Z"),
      a("B", "2027-01-01T10:30:00Z"),
      { ...a("C", "2027-01-01T11:00:00Z"), locked: true },
    ];
    const result = proposeSchedule(activities, [
      { from: "A", to: "B", type: "FS", lag: 15 },
      { from: "B", to: "C", type: "FS", lag: 0 },
    ]);
    expect(result.changes).toHaveLength(1);
    expect(result.blocked).toEqual(["C"]);
    expect(activities[1].start).toBe("2027-01-01T10:30:00Z");
  });
  it("rejects cyclic graphs", () => {
    expect(() =>
      proposeSchedule(
        [a("A", "2027-01-01T10:00:00Z"), a("B", "2027-01-01T11:00:00Z")],
        [
          { from: "A", to: "B", type: "SS", lag: 0 },
          { from: "B", to: "A", type: "SS", lag: 0 },
        ],
      ),
    ).toThrow("Circular");
  });
});
describe("event time zones", () => {
  it("resolves local times to instants", () => {
    expect(localInstant("2027-01-01T12:00", "America/New_York")).toBe(
      "2027-01-01T17:00:00Z",
    );
    expect(instantMillis("2027-01-01T12:00:00-05:00")).toBe(
      Date.parse("2027-01-01T17:00:00Z"),
    );
  });
  it("rejects daylight-saving gaps and ambiguities", () => {
    expect(() =>
      localInstant("2027-03-14T02:30", "America/New_York"),
    ).toThrow();
    expect(() =>
      localInstant("2027-11-07T01:30", "America/New_York"),
    ).toThrow();
  });
});
it("parses currency exactly and rejects fractional minor units", () => {
  expect(minorUnits("107.68")).toBe(10768);
  expect(formatMinor(10768)).toBe("107.68");
  expect(() => minorUnits("1.001")).toThrow();
});
it("applies discounts and configurable rounding", () => {
  const result = calculate(
    [
      { id: "a", name: "Base", unit: "fixed", amount: 101 },
      {
        id: "b",
        name: "Fee",
        unit: "percent",
        amount: 5000,
        bases: ["a"],
        rounding: "down",
      },
      { id: "c", name: "Discount", unit: "discount", amount: 20, bases: ["a"] },
    ],
    counts,
  );
  expect(result.total).toBe(131);
});
it("checks venue hours, coverage, travel and shared resources", () => {
  const f = conflicts([
    { ...a("A", "2027-01-01T10:00:00Z"), resources: ["sound"] },
    {
      ...a("B", "2027-01-01T11:10:00Z"),
      travelBefore: 20,
      coverageMinutes: 30,
      venueClose: "2027-01-01T12:00:00Z",
      resources: ["sound"],
    },
    {
      ...a("C", "2027-01-01T10:30:00Z"),
      vendor: "Other",
      location: "Other",
      resources: ["sound"],
    },
  ]);
  expect(f.some((x) => x.message.includes("transition"))).toBe(true);
  expect(f.some((x) => x.message.includes("coverage"))).toBe(true);
  expect(f.some((x) => x.message.includes("closing"))).toBe(true);
  expect(f.some((x) => x.message.includes("Overlaps"))).toBe(true);
});
it("honors start-to-start and finish-to-finish dependencies", () => {
  const result = proposeSchedule(
    [
      a("A", "2027-01-01T10:00:00Z"),
      a("B", "2027-01-01T10:00:00Z"),
      a("C", "2027-01-01T10:00:00Z"),
    ],
    [
      { from: "A", to: "B", type: "SS", lag: 15 },
      { from: "B", to: "C", type: "FF", lag: 10 },
    ],
  );
  expect(result.activities.find((a) => a.id === "B")?.start).toBe(
    "2027-01-01T10:15:00.000Z",
  );
  expect(result.activities.find((a) => a.id === "C")?.start).toBe(
    "2027-01-01T10:25:00.000Z",
  );
});
