// Applies supabase/migrations/*.sql to the database in SUPABASE_DB_URL
// (.env.local), each in its own transaction, skipping ones already applied.
// Records versions in supabase_migrations.schema_migrations — the same table
// the Supabase CLI uses, so `supabase db push` stays compatible.
// Usage: node scripts/migrate.mjs [--dry-run]
import { readFileSync, readdirSync } from "node:fs";
import pg from "pg";

const url = readFileSync(".env.local", "utf8")
  .split(/\r?\n/)
  .find((l) => l.startsWith("SUPABASE_DB_URL="))
  ?.slice("SUPABASE_DB_URL=".length)
  .trim();
if (!url) throw new Error("SUPABASE_DB_URL is empty in .env.local");

const dryRun = process.argv.includes("--dry-run");
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
await client.connect();
try {
  await client.query(`create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`);
  const applied = new Set((await client.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const files = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    const [version, ...rest] = f.replace(/\.sql$/, "").split("_");
    if (applied.has(version)) { console.log("skip   ", f); continue; }
    if (dryRun) { console.log("pending", f); continue; }
    const sql = readFileSync(`supabase/migrations/${f}`, "utf8");
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into supabase_migrations.schema_migrations (version, statements, name) values ($1, $2, $3)", [version, [sql], rest.join("_")]);
      await client.query("commit");
      console.log("applied", f);
    } catch (e) {
      await client.query("rollback");
      console.error("FAILED ", f, "—", e.message);
      process.exitCode = 1;
      break;
    }
  }
} finally {
  await client.end();
}
