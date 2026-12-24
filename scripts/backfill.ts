import "dotenv/config";
import { db, pool } from "../lib/db";
import { project } from "../lib/projection";
import { record } from "../lib/schema";
const rows = await db.select().from(record);
await db.transaction(async (tx) => {
  for (const kind of [
    "vendor",
    "quote",
    "activity",
    "payment",
    "expense",
    "scenario",
    "task",
    "contract",
    "allocation",
  ]) {
    for (const row of rows.filter((r) => r.kind === kind))
      await project(tx, row);
  }
  // Revisit activities after all activity rows have been created.
  for (const row of rows.filter((r) => r.kind === "activity"))
    await project(tx, row);
});
await pool.end();
