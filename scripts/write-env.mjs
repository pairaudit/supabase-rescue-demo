// Writes .env.local from `supabase status -o json` (local stack only). Never prints key values.
import { execFileSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

let status;
try {
  status = JSON.parse(execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }));
} catch {
  console.error('`supabase status -o json` failed. Is the local stack running? Try: supabase start');
  process.exit(1);
}
const pick = (...names) => names.map((n) => status[n]).find(Boolean);
const url = pick('API_URL', 'SUPABASE_URL');
const pub = pick('PUBLISHABLE_KEY', 'ANON_KEY');
const sec = pick('SECRET_KEY', 'SERVICE_ROLE_KEY');
if (!url || !pub || !sec) {
  console.error('Missing API URL / publishable / secret key in supabase status output.');
  process.exit(1);
}
const host = new URL(url).hostname;
if (!['127.0.0.1', 'localhost'].includes(host)) {
  console.error(`Refusing non-local API host: ${host}`);
  process.exit(1);
}
let secret = null;
if (existsSync('.env.local')) {
  const m = readFileSync('.env.local', 'utf8').match(/^WEBHOOK_SIGNING_SECRET=(.+)$/m);
  if (m) secret = m[1].trim();
}
secret ??= randomBytes(24).toString('hex');
writeFileSync(
  '.env.local',
  [
    `SUPABASE_URL=${url}`,
    `SUPABASE_PUBLISHABLE_KEY=${pub}`,
    `SUPABASE_SECRET_KEY=${sec}`,
    `WEBHOOK_SIGNING_SECRET=${secret}`,
    // Public by design (browser app): URL and publishable key only, never the secret key.
    `NEXT_PUBLIC_SUPABASE_URL=${url}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${pub}`,
    '',
  ].join('\n'),
);
// Edge Functions read this file via: supabase functions serve --env-file .env.local
console.log(`.env.local written (url=${url}, keys not shown)`);
