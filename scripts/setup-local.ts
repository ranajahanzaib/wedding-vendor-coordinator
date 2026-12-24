import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
const secret = () => randomBytes(32).toString("hex");
const password = secret();
const contents = [
  "POSTGRES_PASSWORD=" + password,
  "DATABASE_URL=postgresql://thirteen:" + password + "@localhost:5432/thirteen",
  "BETTER_AUTH_URL=http://localhost:3000",
  "BETTER_AUTH_SECRET=" + secret(),
  "DEMO_PASSWORD=" + secret(),
  "",
].join("\n");
try {
  await writeFile(".env", contents, { flag: "wx", mode: 0o600 });
  console.log("Created .env with local development credentials.");
} catch (e) {
  if ((e as NodeJS.ErrnoException).code === "EEXIST") {
    console.error(".env already exists; no files were changed.");
    process.exitCode = 1;
  } else throw e;
}
