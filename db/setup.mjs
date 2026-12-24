// Applies db/schema.sql to an empty database in one transaction.
import { readFileSync } from 'node:fs';
import { Client, neonConfig } from '@neondatabase/serverless';

neonConfig.webSocketConstructor ??= globalThis.WebSocket;
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL in .env.local first.');

const client = new Client(url);
await client.connect();
try {
  await client.query('BEGIN');
  await client.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  await client.query('COMMIT');
  console.log('Schema applied.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
