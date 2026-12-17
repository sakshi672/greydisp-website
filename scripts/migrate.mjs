// Applies db/schema.sql to DATABASE_URL. The schema is idempotent (create … if not exists),
// and the app also applies it automatically on first connection; this script is for CI / first deploys.
import { readFile } from 'node:fs/promises';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}
const sql = postgres(url, { prepare: false, max: 1 });
try {
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await sql.unsafe(schema);
  console.log('Schema applied.');
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await sql.end();
}
