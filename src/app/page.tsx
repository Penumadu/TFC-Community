import { getServerSession } from '@/lib/auth/session'
import { getAdminDb, hasAdminCredentials } from '@/lib/firebase/server'
import HomeClient from '@/components/home/HomeClient'

export default async function HomePage() {
  const session = await getServerSession()
  const isAuthenticated = Boolean(session && !session.isAnonymous)

  let members: number | null = null
  let tradespeople: number | null = null
  let venues: number | null = null

  if (isAuthenticated && hasAdminCredentials()) {
    try {
      const adminDb = await getAdminDb()
      const [profilesSnap, tradesSnap, venuesSnap] = await Promise.all([
        adminDb.collection('profiles').count().get(),
        adminDb.collection('tradespeople').where('is_active', '==', true).count().get(),
        adminDb
          .collection('venues')
          .where('is_active', '==', true)
          .where('admin_verified', '==', true)
          .count()
          .get(),
      ])
      members = profilesSnap.data().count
      tradespeople = tradesSnap.data().count
      venues = venuesSnap.data().count
    } catch (err) {
      console.warn('HomePage stats fetch skipped:', err)
    }
  }

  return (
    <HomeClient
      isAuthenticated={isAuthenticated}
      stats={{ members, tradespeople, venues }}
    />
  )
}
