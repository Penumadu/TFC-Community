import Header from '@/components/layout/Header'
import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth/session'
import { getAdminDb, hasAdminCredentials } from '@/lib/firebase/server'

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession()

  if (!session) {
    redirect('/login')
  }

  let displayName = session.email
    ? session.email.split('@')[0]
    : session.phone
      ? 'Verified Member'
      : 'Member'
  let isAdmin = false

  if (hasAdminCredentials()) {
    try {
      const adminDb = await getAdminDb()
      const profileDoc = await adminDb.collection('profiles').doc(session.uid).get()
      if (profileDoc.exists) {
        const data = profileDoc.data()
        if (typeof data?.display_name === 'string' && data.display_name.trim()) {
          displayName = data.display_name
        }
        isAdmin = data?.is_admin === true
      }
    } catch (err) {
      console.warn('PortalLayout profile read skipped:', err)
    }
  }

  return (
    <>
      <Header isAuthenticated={true} userDisplayName={displayName} isAdmin={isAdmin} />
      <main id="main-content" className="flex-1 bg-bg">
        {children}
      </main>
      <footer className="bg-secondary text-white/60 py-6 text-center text-sm" role="contentinfo">
        <span>TFC Community Portal — Halton Region &amp; GTA</span>
      </footer>
    </>
  )
}
