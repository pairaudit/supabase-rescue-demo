// HARDENED (C6): verify_jwt = false (webhook), but every request must carry
//   x-timestamp: <unix seconds>   x-signature: hex(HMAC-SHA256(`${timestamp}.${rawBody}`))
// Signature is checked in constant time, timestamps older than 300 s are rejected,
// and the event id is stored in webhook_events so a replay has no side effect.
import { createClient } from 'npm:@supabase/supabase-js@2'

const url = Deno.env.get('SUPABASE_URL')!
const secret = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const signingSecret = Deno.env.get('WEBHOOK_SIGNING_SECRET')
const MAX_AGE_SECONDS = 300
const enc = new TextEncoder()
const json = (body: unknown, status = 200) => Response.json(body, { status })

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null
  return Uint8Array.from(hex.match(/../g)!.map((b) => parseInt(b, 16)))
}

Deno.serve(async (req) => {
  if (!signingSecret) return json({ error: 'webhook not configured' }, 500)
  const rawBody = await req.text()
  const timestamp = req.headers.get('x-timestamp') ?? ''
  const sig = hexToBytes(req.headers.get('x-signature') ?? '')
  const ts = Number(timestamp)
  if (!sig || !Number.isFinite(ts)) return json({ error: 'missing signature' }, 401)
  if (Math.abs(Date.now() / 1000 - ts) > MAX_AGE_SECONDS) return json({ error: 'stale timestamp' }, 401)

  const key = await crypto.subtle.importKey(
    'raw', enc.encode(signingSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'],
  )
  // subtle.verify compares in constant time.
  const ok = await crypto.subtle.verify('HMAC', key, sig, enc.encode(`${timestamp}.${rawBody}`))
  if (!ok) return json({ error: 'bad signature' }, 401)

  let evt: { id?: string; type?: string; invoice_id?: string }
  try { evt = JSON.parse(rawBody) } catch { return json({ error: 'bad json' }, 400) }
  if (!evt.id) return json({ error: 'missing event id' }, 400)

  const admin = createClient(url, secret)
  const { error: dupErr } = await admin.from('webhook_events').insert({ id: evt.id })
  if (dupErr) {
    if (dupErr.code === '23505') return json({ ok: true, duplicate: true }) // replay: no side effect
    return json({ error: 'event store failed' }, 500)
  }
  if (evt.type === 'invoice.paid' && evt.invoice_id) {
    const { error } = await admin.from('invoices').update({ status: 'paid' }).eq('id', evt.invoice_id)
    if (error) {
      await admin.from('webhook_events').delete().eq('id', evt.id) // let the sender retry
      return json({ error: 'update failed' }, 500)
    }
  }
  return json({ ok: true })
})
