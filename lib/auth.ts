import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { db } from "./db";
import * as schema from "./schema";
const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 32)
  throw Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  rateLimit: { enabled: true },
  secret,
  baseURL: process.env.BETTER_AUTH_URL,
});
