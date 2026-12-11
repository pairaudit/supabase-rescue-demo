import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

export function loadEnv(file = '.env.local') {
  if (!existsSync(file)) throw new Error(`${file} not found. Run: node scripts/write-env.mjs`);
  const env = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  for (const k of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY']) {
    if (!env[k]) throw new Error(`${k} missing in ${file}`);
  }
  const host = new URL(env.SUPABASE_URL).hostname;
  if (!['127.0.0.1', 'localhost'].includes(host)) {
    throw new Error(`Refusing non-local host: ${host}`);
  }
  return env;
}

export const USERS = {
  alice: { email: 'alice@alpha.test', password: 'alice-local-pass-1', org: 'org_alpha', role: 'admin' },
  bob: { email: 'bob@beta.test', password: 'bob-local-pass-1', org: 'org_beta', role: 'member' },
};

export function gitBranch() {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export function client(env) {
  const base = env.SUPABASE_URL;
  async function call(path, opts = {}) {
    const { method = 'GET', key, token, body, headers = {} } = opts;
    const h = { apikey: key ?? env.SUPABASE_PUBLISHABLE_KEY, ...headers };
    h.Authorization = `Bearer ${token ?? key ?? env.SUPABASE_PUBLISHABLE_KEY}`;
    if (body !== undefined && typeof body !== 'string') h['Content-Type'] = 'application/json';
    const res = await fetch(base + path, {
      method,
      headers: h,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, text, json };
  }
  async function signIn(u) {
    const r = await call('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email: u.email, password: u.password },
    });
    if (r.status !== 200 || !r.json?.access_token) throw new Error(`login failed for ${u.email}: HTTP ${r.status}`);
    return r.json.access_token;
  }
  return { call, signIn };
}
