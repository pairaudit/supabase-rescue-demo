import type { ReactNode } from 'react'

export const metadata = { title: 'Client Invoice Portal (intentionally vulnerable demo)' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: '2rem auto', maxWidth: 720, padding: '0 1rem' }}>
        {children}
      </body>
    </html>
  )
}
