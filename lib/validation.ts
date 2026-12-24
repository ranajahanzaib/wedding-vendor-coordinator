import { z } from "zod";
const short = z.string().max(300);
const name = z.string().trim().min(1).max(120);
const optional = short.optional();
const nonnegative = z.number().int().min(0).max(2147483647);
const iso = z
  .string()
  .refine((s) => Number.isFinite(Date.parse(s)), "Invalid timestamp");
export const recordSchemas = {
  vendor: z.object({
    name,
    category: optional,
    status: optional,
    contact: optional,
    email: z.union([z.email(), z.literal("")]).optional(),
    phone: optional,
    website: optional,
    address: optional,
    notes: z.string().max(10000).optional(),
  }),
  activity: z.object({
    name,
    start: iso,
    minutes: nonnegative,
    vendor: optional,
    location: optional,
    locked: z.boolean().optional(),
    predecessors: z.array(short).optional(),
    dependencies: z
      .array(
        z.object({
          from: short,
          type: z.enum(["FS", "SS", "FF"]),
          lag: z.number().int(),
        }),
      )
      .optional(),
    resources: z.array(short).optional(),
    earliest: iso.optional().or(z.literal("")),
    latest: iso.optional().or(z.literal("")),
    arrival: iso.optional().or(z.literal("")),
    departure: iso.optional().or(z.literal("")),
    setup: nonnegative.optional(),
    teardown: nonnegative.optional(),
    responsible: optional,
    travelBefore: nonnegative.optional(),
    coverageMinutes: nonnegative.optional(),
    venueOpen: iso.optional().or(z.literal("")),
    venueClose: iso.optional().or(z.literal("")),
  }),
  payment: z.object({
    name,
    amount: nonnegative,
    status: optional,
    date: optional,
  }),
  expense: z.object({ name, amount: nonnegative, category: optional }),
  scenario: z.object({
    name,
    guests: nonnegative,
    adults: nonnegative,
    children: nonnegative,
    hours: nonnegative,
  }),
  task: z.object({ name, status: optional }),
  allocation: z.object({
    name,
    amount: nonnegative,
    contingency: z.boolean().optional(),
  }),
  contract: z.object({
    name,
    amount: nonnegative.optional(),
    status: optional,
  }),
};
export function validZone(zone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
export function validCurrency(currency: string) {
  return (
    /^[A-Z]{3}$/.test(currency) &&
    Intl.supportedValuesOf("currency").includes(currency)
  );
}
