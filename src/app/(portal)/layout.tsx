import Link from 'next/link'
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

  if (!session) {
    redirect('/login')
  }

  const isGuest = Boolean(session.isAnonymous)

  let displayName = isGuest
    ? 'Guest Contributor'
    : session.email
      ? session.email.split('@')[0]
      : session.phone
        ? 'Verified Member'
        : 'Member'
  let isAdmin = false

  if (!isGuest && hasAdminCredentials()) {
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
      <Header
        isAuthenticated={!isGuest}
        isGuest={isGuest}
        userDisplayName={displayName}
        isAdmin={isAdmin}
      />
      <div className="flex flex-1 min-h-0">
        {!isGuest && <PortalRail isAdmin={isAdmin} />}
        <main id="main-content" className="flex-1 min-w-0">
          {isGuest && (
            <div className="bg-blue-50 border-b border-blue-200 px-4 py-3">
              <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-2 text-slate-800">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-300 text-blue-900 font-semibold text-xs">
                    Guest Mode · Add Data Only
                  </span>
                  <span className="text-slate-600">
                    You can submit new listings below. Sign in to browse &amp; search community data.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/directory/new"
                    className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-blue-400 text-xs font-medium"
                  >
                    + Tradesperson
                  </Link>
                  <Link
                    href="/venues/new"
                    className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-blue-400 text-xs font-medium"
                  >
                    + Venue
                  </Link>
                  <Link
                    href="/childcare/new"
                    className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-blue-400 text-xs font-medium"
                  >
                    + Childcare
                  </Link>
                  <Link
                    href="/login"
                    className="px-3 py-1 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF]"
                  >
                    Sign In
                  </Link>
                </div>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
      <footer
        className="border-t border-slate-200 bg-white text-slate-500 py-5 text-center text-xs"
        role="contentinfo"
      >
        <span>TFC Community Portal — Halton Region &amp; GTA</span>
      </footer>
    </>
  )
}
