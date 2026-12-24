// The Cloudflare adapter copies every .env file into the Worker bundle. Keep
// only the public values: the rest are Worker secrets (`wrangler secret bulk`).
import { readFileSync, writeFileSync } from 'node:fs';

const file = '.open-next/cloudflare/next-env.mjs';
const before = readFileSync(file, 'utf8');
const after = before.replace(/^(export const \w+ = )(\{.*\});?$/gm, (_, name, json) => {
  const env = Object.entries(JSON.parse(json)).filter(([key]) => key.startsWith('NEXT_PUBLIC_'));
  return `${name}${JSON.stringify(Object.fromEntries(env))};`;
});
if (after === before) throw new Error(`${file} has a new format: check it for secrets before deploying.`);
writeFileSync(file, after);
