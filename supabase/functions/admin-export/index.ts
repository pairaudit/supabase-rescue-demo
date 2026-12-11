// HARDENED (C5): verify_jwt stays on, but the code authenticates the user itself.
// 401 without a user JWT (a publishable key is not a user), 403 for non-admins,
// and only the caller's own org rows are returned.
// Uses supabase.auth.getClaims(); npm:@supabase/server was not needed.
import { createClient } from 'npm:@supabase/supabase-js@2'

const url = Deno.env.get('SUPABASE_URL')!
const secret = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const json = (body: unknown, status = 200) => Response.json(body, { status })

Deno.serve(async (req) => {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'missing bearer token' }, 401)

  const admin = createClient(url, secret)
  const { data, error } = await admin.auth.getClaims(token)
  const claims = data?.claims
  if (error || !claims?.sub || claims.role !== 'authenticated') {
    return json({ error: 'user JWT required' }, 401)
  }

  const { data: memberships, error: mErr } = await admin
    .from('org_memberships')
    .select('org_id')
    .eq('user_id', claims.sub)
    .eq('role', 'admin')
  if (mErr) return json({ error: 'lookup failed' }, 500)
  if (!memberships?.length) return json({ error: 'admin role required' }, 403)

  const { data: invoices, error: iErr } = await admin
    .from('invoices')
    .select('*')
    .in('org_id', memberships.map((m) => m.org_id))
  if (iErr) return json({ error: 'export failed' }, 500)
  return json({ invoices })
})
