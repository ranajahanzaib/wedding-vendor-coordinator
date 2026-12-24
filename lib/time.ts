import { Temporal } from "@js-temporal/polyfill";
/** Reject ambiguous and nonexistent local times so the user can choose an explicit offset. */
export function localInstant(local: string, zone: string): string {
  return Temporal.PlainDateTime.from(local)
    .toZonedDateTime(zone, { disambiguation: "reject" })
    .toInstant()
    .toString();
}
export function instantMillis(value: string): number {
  return Temporal.Instant.from(value).epochMilliseconds;
}
