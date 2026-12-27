// Applies a SQL file to the database in DATABASE_URL_UNPOOLED (or .env.development.local).
// Usage: node scripts/apply-sql.mjs db/migrations/2026-12-27-resolutions.sql
import { readFileSync, existsSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

const file = process.argv[2];
if (!file) throw new Error('Usage: node scripts/apply-sql.mjs <file.sql>');

let url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url && existsSync('.env.development.local')) {
  const env = Object.fromEntries(readFileSync('.env.development.local', 'utf8').split('\n')
    .filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
  url = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
}
if (!url) throw new Error('No database URL');

const sql = neon(url);
const text = readFileSync(file, 'utf8');
// Split on statement ends; the migrations have no functions or dollar-quoted bodies.
const statements = text.split(/;\s*(?:\r?\n|$)/).map((s) => s.replace(/^\s*--.*$/gm, '').trim())
  .filter((s) => s && !/^(BEGIN|COMMIT)$/i.test(s));
for (const statement of statements) {
  await sql.query(statement);
}
console.log(`Applied ${statements.length} statements from ${file}`);
