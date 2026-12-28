'use client'

import { useEffect, useState } from 'react'
import { WifiOff, X } from 'lucide-react'
import { addDoc, collection, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'
import { db, isFirebaseConfigured } from '@/lib/firebase/client'
import { processSyncQueue, type SyncQueueItem } from '@/lib/db/offline'
import { recalculateEntityRating } from '@/lib/firebase/firestore-helpers'
import { useAuth } from '@/lib/auth/AuthContext'
import { useT } from '@/lib/i18n/LanguageContext'
import type { EntityCollection, ReviewCollection } from '@/lib/types/domain'

export default function OfflineSyncManager() {
  const { user } = useAuth()
  const { t } = useT()
  const [isOffline, setIsOffline] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const syncState = () => {
      const offline = !navigator.onLine
      setIsOffline(offline)
      if (!offline) setDismissed(false)
    }

    syncState()
    window.addEventListener('online', syncState)
    window.addEventListener('offline', syncState)
    return () => {
      window.removeEventListener('online', syncState)
      window.removeEventListener('offline', syncState)
    }
  }, [])

  useEffect(() => {
    if (!isFirebaseConfigured || !user) return

    const runSync = async () => {
      if (!navigator.onLine) return
      await processSyncQueue(async (item: SyncQueueItem) => {
        const p = item.payload
        if (item.action === 'review') {
          const reviewsCollection = String(p.reviewsCollection) as ReviewCollection
          const entityCollection = String(p.entityCollection) as EntityCollection
          const entityIdField = String(p.entityIdField)
          const entityId = String(p.entityId)
          const reviewId = `${entityId}_${user.uid}`
          const reviewRef = doc(db, reviewsCollection, reviewId)
          const existingSnap = await getDoc(reviewRef).catch(() => null)
          const reviewData: Record<string, unknown> = {
            [entityIdField]: entityId,
            reviewer_id: user.uid,
            rating: Number(p.rating),
            title: typeof p.title === 'string' ? p.title : null,
            body: typeof p.body === 'string' ? p.body : null,
            is_flagged: false,
            is_approved: true,
            updated_at: new Date().toISOString(),
          }
          if (!existingSnap?.exists()) {
            reviewData.created_at = new Date(item.created_at).toISOString()
          }
          await setDoc(reviewRef, reviewData, { merge: true })
          await recalculateEntityRating(entityCollection, reviewsCollection, entityId)
        } else if (item.action === 'availability_toggle') {
          await updateDoc(doc(db, 'profiles', user.uid), {
            availability: String(p.availability),
            updated_at: new Date().toISOString(),
          })
        } else if (item.action === 'coop_log') {
          await addDoc(collection(db, 'coop_ledger'), {
            ...p,
            parent_id: user.uid,
            created_at: new Date(item.created_at).toISOString(),
            updated_at: new Date().toISOString(),
          })
        } else if (item.action === 'handshake') {
          await addDoc(collection(db, 'handshake_requests'), {
            ...p,
            requester_id: user.uid,
            created_at: new Date(item.created_at).toISOString(),
          })
        } else if (item.action === 'vouch_request') {
          await addDoc(collection(db, 'vouches'), {
            ...p,
            voucher_id: user.uid,
            created_at: new Date(item.created_at).toISOString(),
          })
        }
      })
    }

    const handleOnline = () => {
      void runSync()
    }
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_READY') {
        void runSync()
      }
    }

    window.addEventListener('online', handleOnline)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage)
    }

    if (navigator.onLine) {
      void runSync()
    }

    return () => {
      window.removeEventListener('online', handleOnline)
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage)
      }
    }
  }, [user])

  if (!isOffline || dismissed) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-warning text-white px-4 py-2 text-sm flex items-center justify-center gap-2 z-[60]"
    >
      <WifiOff className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      <span>{t('offline.banner')}</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="ml-2 p-0.5 rounded hover:bg-white/20 transition-colors"
        aria-label={t('common.close')}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
