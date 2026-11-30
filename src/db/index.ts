import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// prepare: false is required behind Neon's pooled (PgBouncer) connection string.
export const db = drizzle(postgres(process.env.DATABASE_URL!, { prepare: false }), { schema, casing: "snake_case" });
