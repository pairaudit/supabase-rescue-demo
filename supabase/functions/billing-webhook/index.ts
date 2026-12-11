// VULNERABLE (C6): verify_jwt = false is correct for a webhook, but there is no signature check,
// so any forged POST marks an invoice as paid.
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const evt = await req.json().catch(() => null)
  if (!evt) return Response.json({ error: 'bad json' }, { status: 400 })
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  if (evt.type === 'invoice.paid') {
    const { error } = await admin.from('invoices').update({ status: 'paid' }).eq('id', evt.invoice_id)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  }
  return Response.json({ ok: true })
})
