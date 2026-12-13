import "dotenv/config";
import Database from "better-sqlite3";
import { createClient } from "@libsql/client";

const localDb = new Database("data/event_booking.sqlite", { readonly: true });
const turso = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

async function migrate() {
  // 1. Copy table schemas
  const tables = localDb
    .prepare("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all();

  for (const table of tables) {
    const createSql = table.sql.replace(/^CREATE TABLE/i, "CREATE TABLE IF NOT EXISTS");
    await turso.execute(createSql);
    console.log(`Created table: ${table.name}`);
  }

  // 2. Copy all rows from each table
  for (const table of tables) {
    const rows = localDb.prepare(`SELECT * FROM "${table.name}"`).all();
    if (rows.length === 0) continue;

    const cols = Object.keys(rows[0]);
    const placeholders = cols.map(() => "?").join(", ");
    const colList = cols.map((c) => `"${c}"`).join(", ");
    const sql = `INSERT OR REPLACE INTO "${table.name}" (${colList}) VALUES (${placeholders})`;

    for (const row of rows) {
      await turso.execute({ sql, args: cols.map((c) => row[c]) });
    }
    console.log(`Copied ${rows.length} rows into ${table.name}`);
  }

  // 3. Copy custom indexes
  const indexes = localDb
    .prepare("SELECT sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL")
    .all();

  for (const idx of indexes) {
    const idxSql = idx.sql.replace(/^CREATE( UNIQUE)? INDEX/i, "CREATE$1 INDEX IF NOT EXISTS");
    await turso.execute(idxSql);
  }

  console.log("Migration complete!");
  localDb.close();
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});