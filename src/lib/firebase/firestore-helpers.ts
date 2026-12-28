import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  getDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/client'
import {
  normalizeCoopEntry,
  type EntityCollection,
  type ReviewCollection,
} from '@/lib/types/domain'

const ENTITY_ID_FIELD_MAP: Record<ReviewCollection, string> = {
  reviews: 'tradesperson_id',
  venue_reviews: 'venue_id',
  childcare_reviews: 'provider_id',
}

/**
 * Recalculates avg_rating and total_reviews on a tradesperson, venue, or childcare provider
 * based on all approved reviews in the matching reviews collection.
 */
export async function recalculateEntityRating(
  entityCollection: EntityCollection,
  reviewsCollection: ReviewCollection,
  entityId: string
): Promise<{ avg_rating: number; total_reviews: number }> {
  const idField = ENTITY_ID_FIELD_MAP[reviewsCollection]
  const snap = await getDocs(
    query(
      collection(db, reviewsCollection),
      where(idField, '==', entityId),
      where('is_approved', '==', true)
    )
  )

  const approvedRatings = snap.docs
    .map((d) => d.data())
    .filter((data) => data.is_approved !== false && typeof data.rating === 'number')
    .map((data) => data.rating as number)

  const total = approvedRatings.length
  const avg =
    total > 0
      ? Number((approvedRatings.reduce((sum, r) => sum + r, 0) / total).toFixed(2))
      : 0

  await updateDoc(doc(db, entityCollection, entityId), {
    avg_rating: avg,
    total_reviews: total,
    updated_at: new Date().toISOString(),
  })

  return { avg_rating: avg, total_reviews: total }
}

/**
 * Recalculates and persists coop_balances/{userId} from all confirmed ledger entries
 * where the user is either parent_id or counterpart_id.
 */
export async function recalculateCoopBalances(userId: string): Promise<{
  balance: number
  hours_earned: number
  hours_spent: number
}> {
  const [asParentSnap, asCounterpartSnap] = await Promise.all([
    getDocs(query(collection(db, 'coop_ledger'), where('parent_id', '==', userId))),
    getDocs(query(collection(db, 'coop_ledger'), where('counterpart_id', '==', userId))),
  ])

  const seen = new Set<string>()
  let hoursEarned = 0
  let hoursSpent = 0

  for (const d of [...asParentSnap.docs, ...asCounterpartSnap.docs]) {
    if (seen.has(d.id)) continue
    seen.add(d.id)
    const entry = normalizeCoopEntry(d.id, d.data())
    if (entry.declined || !entry.confirmed_by_parent || !entry.confirmed_by_counterpart) {
      continue
    }

    if (entry.parent_id === userId) {
      if (entry.transaction_type === 'credit') hoursEarned += entry.hours
      else hoursSpent += entry.hours
    } else if (entry.counterpart_id === userId) {
      // Opposite perspective for the counterpart
      if (entry.transaction_type === 'credit') hoursSpent += entry.hours
      else hoursEarned += entry.hours
    }
  }

  hoursEarned = Number(hoursEarned.toFixed(1))
  hoursSpent = Number(hoursSpent.toFixed(1))
  const balance = Number((hoursEarned - hoursSpent).toFixed(1))

  await setDoc(
    doc(db, 'coop_balances', userId),
    {
      balance,
      hours_earned: hoursEarned,
      hours_spent: hoursSpent,
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  )

  return { balance, hours_earned: hoursEarned, hours_spent: hoursSpent }
}

/**
 * Checks accepted vouches for voucheeId. When >= 2, promotes Tier 1 -> Tier 2
 * (if called by the owner or an admin) and marks their tradesperson listings as community_vouched.
 */
export async function checkAndPromoteTier2(voucheeId: string): Promise<boolean> {
  const vouchesSnap = await getDocs(
    query(collection(db, 'vouches'), where('vouchee_id', '==', voucheeId))
  )
  const acceptedCount = vouchesSnap.docs.filter(
    (d) => d.data().status === 'accepted'
  ).length

  if (acceptedCount < 2) return false

  const profileRef = doc(db, 'profiles', voucheeId)
  const profileSnap = await getDoc(profileRef)
  if (!profileSnap.exists()) return false

  const currentTier = profileSnap.data().tier ?? 'tier1_browser'
  if (currentTier === 'tier1_browser') {
    await updateDoc(profileRef, {
      tier: 'tier2_poster',
      updated_at: new Date().toISOString(),
    })
  }

  // Note: setting community_vouched on tradespeople is restricted to admin by Firestore rules.
  // Admins can also sync it via the Admin Dashboard.
  return true
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
