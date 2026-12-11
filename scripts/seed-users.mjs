// Idempotent seed: auth users, orgs, memberships, profiles, 3 invoices per org. Local only.
import { loadEnv, client, USERS } from './lib.mjs';

const env = loadEnv();
const { call } = client(env);
const admin = (path, opts = {}) => call(path, { key: env.SUPABASE_SECRET_KEY, ...opts });

export const ORGS = {
  org_alpha: { id: '00000000-0000-0000-0000-0000000000a1', name: 'Alpha Corp' },
  org_beta: { id: '00000000-0000-0000-0000-0000000000b1', name: 'Beta Ltd' },
};
const upsert = { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } };

async function ensureUser(u) {
  const r = await admin('/auth/v1/admin/users', {
    method: 'POST', body: { email: u.email, password: u.password, email_confirm: true },
  });
  if (r.status === 200 || r.status === 201) return r.json.id;
  const list = await admin('/auth/v1/admin/users?per_page=200');
  const found = list.json?.users?.find((x) => x.email === u.email);
  if (!found) throw new Error(`cannot create or find ${u.email}: HTTP ${r.status}`);
  return found.id;
}
function must(label, r) {
  if (r.status >= 300) throw new Error(`${label} failed: HTTP ${r.status} ${r.text.slice(0, 200)}`);
}

const ids = {};
for (const [k, u] of Object.entries(USERS)) ids[k] = await ensureUser(u);

for (const o of Object.values(ORGS)) must('organizations', await admin('/rest/v1/organizations', { ...upsert, body: o }));
for (const [k, u] of Object.entries(USERS)) {
  must('profiles', await admin('/rest/v1/profiles', {
    ...upsert, body: { id: ids[k], full_name: k[0].toUpperCase() + k.slice(1), role: u.role },
  }));
  must('org_memberships', await admin('/rest/v1/org_memberships?on_conflict=user_id,org_id', {
    ...upsert, body: { user_id: ids[k], org_id: ORGS[u.org].id, role: u.role },
  }));
}
const invoices = [];
for (const [k, u] of Object.entries(USERS)) {
  const tag = k === 'alice' ? 'a' : 'b';
  for (let i = 1; i <= 3; i++) {
    invoices.push({
      id: `10000000-0000-0000-0000-00000000${tag}0${i}0`,
      org_id: ORGS[u.org].id,
      created_by: ids[k],
      client_name: `${ORGS[u.org].name} client ${i}`,
      amount_cents: 10000 * i,
      status: 'draft',
    });
  }
}
must('invoices', await admin('/rest/v1/invoices', { ...upsert, body: invoices }));
console.log(`seeded: ${Object.keys(USERS).length} users, ${Object.keys(ORGS).length} orgs, ${invoices.length} invoices`);
