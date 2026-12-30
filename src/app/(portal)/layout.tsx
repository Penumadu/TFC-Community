import Header from '@/components/layout/Header'
import PortalRail from '@/components/layout/PortalRail'
import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth/session'
import { getAdminDb, hasAdminCredentials } from '@/lib/firebase/server'

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession()

  if (!session || session.isAnonymous) {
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
      <div className="flex flex-1 min-h-0">
        <PortalRail isAdmin={isAdmin} />
        <main id="main-content" className="flex-1 min-w-0">
          {children}
        </main>
      </div>
      <footer
        className="border-t border-white/[0.1] bg-[#161A2E]/90 text-slate-500 py-5 text-center text-xs"
        role="contentinfo"
      >
        <span>TFC Community Portal — Halton Region &amp; GTA</span>
      </footer>
    </>
  )
}
