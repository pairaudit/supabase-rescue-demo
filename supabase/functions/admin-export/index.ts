// VULNERABLE (C5): verify_jwt = true is the only gate. The gateway accepts the publishable key,
// and this code uses the secret key without ever checking WHO is calling.
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (_req) => {
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const { data, error } = await admin.from('invoices').select('*')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ invoices: data })
})
