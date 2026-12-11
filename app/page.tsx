'use client'
// Minimal sign-in + invoice list. Talks to the LOCAL Supabase stack only.
// On branch `vulnerable` the list shows EVERY tenant's invoices (C1); on `main` only your org's.
import { useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'

type Invoice = { id: string; org_id: string; client_name: string; amount_cents: number; status: string }

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

export default function Home() {
  const [supabase] = useState(() => (url && key ? createBrowserClient(url, key) : null))
  const [email, setEmail] = useState('bob@beta.test')
  const [password, setPassword] = useState('')
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [message, setMessage] = useState('')

  if (!supabase) return <p>Run <code>npm run seed</code> first: NEXT_PUBLIC_SUPABASE_* are missing in .env.local.</p>

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    if (error) return setMessage(error.message)
    const { data, error: qErr } = await supabase!.from('invoices').select('*').order('client_name')
    setMessage(qErr ? qErr.message : `${data?.length ?? 0} invoices visible to ${email}`)
    setInvoices((data as Invoice[]) ?? [])
  }

  return (
    <main>
      <h1>Client Invoice Portal</h1>
      <p><strong>Intentionally vulnerable demo. Local only.</strong></p>
      <form onSubmit={signIn} style={{ display: 'grid', gap: 8, maxWidth: 320 }}>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" />
        <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" type="password" />
        <button type="submit">Sign in</button>
      </form>
      <p>{message}</p>
      {invoices && (
        <table>
          <thead><tr><th align="left">Client</th><th align="left">Org</th><th align="right">Amount</th><th align="left">Status</th></tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td>{i.client_name}</td>
                <td>{i.org_id.slice(-2)}</td>
                <td align="right">{(i.amount_cents / 100).toFixed(2)}</td>
                <td>{i.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  )
}
