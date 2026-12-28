'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { Flag, MessageSquare, CheckCircle, AlertCircle } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { enqueueSyncAction } from '@/lib/db/offline'
import { formatShortDate, recalculateEntityRating } from '@/lib/firebase/firestore-helpers'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating } from '@/components/ui/index'
import {
  normalizeTimestamp,
  type EntityCollection,
  type Review,
  type ReviewCollection,
} from '@/lib/types/domain'

interface ReviewSectionProps {
  entityCollection: EntityCollection
  reviewsCollection: ReviewCollection
  entityIdField: 'tradesperson_id' | 'venue_id' | 'provider_id'
  entityId: string
  onRatingUpdated?: (avg: number, count: number) => void
}

export default function ReviewSection({
  entityCollection,
  reviewsCollection,
  entityIdField,
  entityId,
  onRatingUpdated,
}: ReviewSectionProps) {
  const { user, profile } = useAuth()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [flaggingId, setFlaggingId] = useState<string | null>(null)

  const loadReviews = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await getDocs(
        query(
          collection(db, reviewsCollection),
          where(entityIdField, '==', entityId),
          where('is_approved', '==', true)
        )
      )
      const list: Review[] = snap.docs
        .map((d) => {
          const data = d.data()
          return {
            id: d.id,
            entity_id: entityId,
            reviewer_id: String(data.reviewer_id ?? ''),
            rating: typeof data.rating === 'number' ? data.rating : 0,
            title: typeof data.title === 'string' ? data.title : null,
            body: typeof data.body === 'string' ? data.body : null,
            is_flagged: Boolean(data.is_flagged),
            flag_reason: typeof data.flag_reason === 'string' ? data.flag_reason : null,
            is_approved: data.is_approved !== false,
            created_at: normalizeTimestamp(data.created_at),
            updated_at: normalizeTimestamp(data.updated_at),
          }
        })
        .filter((r) => r.is_approved)

      // Fetch reviewer display names
      const uniqueIds = Array.from(new Set(list.map((r) => r.reviewer_id).filter(Boolean)))
      const nameMap = new Map<string, string>()
      await Promise.all(
        uniqueIds.map(async (uid) => {
          try {
            const pSnap = await getDoc(doc(db, 'profiles', uid))
            if (pSnap.exists()) {
              const name = pSnap.data().display_name
              if (typeof name === 'string' && name.trim()) {
                nameMap.set(uid, name)
              }
            }
          } catch {
            // ignore missing profile
          }
        })
      )

      const enriched = list
        .map((r) => ({ ...r, reviewer_name: nameMap.get(r.reviewer_id) ?? 'Community Member' }))
        .sort((a, b) => (b.updated_at ?? b.created_at ?? '').localeCompare(a.updated_at ?? a.created_at ?? ''))

      setReviews(enriched)

      if (user) {
        const mine = enriched.find((r) => r.reviewer_id === user.uid)
        if (mine) {
          setRating(mine.rating)
          setTitle(mine.title ?? '')
          setBody(mine.body ?? '')
        }
      }
    } catch (err) {
      console.error('Failed to load reviews:', err)
    } finally {
      setLoading(false)
    }
  }, [entityId, entityIdField, reviewsCollection, user])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadReviews()
    }, 0)
    return () => clearTimeout(t)
  }, [loadReviews])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      setError('Please sign in to submit a review.')
      return
    }
    if (rating < 1 || rating > 5) {
      setError('Please choose a star rating from 1 to 5.')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    const payload = {
      entityCollection,
      reviewsCollection,
      entityIdField,
      entityId,
      rating,
      title: title.trim() || null,
      body: body.trim() || null,
    }

    try {
      if (!navigator.onLine) {
        await enqueueSyncAction('review', payload)
        setSuccess('You are offline. Your review has been queued and will sync when you reconnect.')
        return
      }

      const now = new Date().toISOString()
      const reviewId = `${entityId}_${user.uid}`
      const existingReview = reviews.find((r) => r.reviewer_id === user.uid)
      const reviewData: Record<string, unknown> = {
        [entityIdField]: entityId,
        reviewer_id: user.uid,
        reviewer_name: profile?.display_name ?? 'Community Member',
        rating,
        title: title.trim() || null,
        body: body.trim() || null,
        is_flagged: false,
        is_approved: true,
        updated_at: now,
      }
      if (!existingReview) {
        reviewData.created_at = now
      }
      await setDoc(doc(db, reviewsCollection, reviewId), reviewData, { merge: true })

      const updated = await recalculateEntityRating(entityCollection, reviewsCollection, entityId)
      onRatingUpdated?.(updated.avg_rating, updated.total_reviews)
      setSuccess('Your review has been published. Thank you!')
      await loadReviews()
    } catch (err) {
      console.error('Review submit error:', err)
      setError(err instanceof Error ? err.message : 'Failed to save your review.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleFlag = async (reviewId: string) => {
    if (!user) return
    setFlaggingId(reviewId)
    try {
      await updateDoc(doc(db, reviewsCollection, reviewId), {
        is_flagged: true,
        flag_reason: 'Flagged by community member for moderation',
        updated_at: new Date().toISOString(),
      })
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, is_flagged: true } : r)))
    } catch (err) {
      console.error('Failed to flag review:', err)
    } finally {
      setFlaggingId(null)
    }
  }

  const existingMine = user ? reviews.some((r) => r.reviewer_id === user.uid) : false

  return (
    <section className="space-y-6" aria-labelledby="reviews-heading">
      <div className="flex items-center justify-between">
        <h2 id="reviews-heading" className="font-heading text-2xl font-bold text-text flex items-center gap-2">
          <MessageSquare className="w-6 h-6 text-secondary" aria-hidden="true" />
          Community Reviews ({reviews.length})
        </h2>
      </div>

      {/* Write / Edit Review */}
      <Card className="p-6">
        <h3 className="font-heading font-bold text-lg text-text mb-4">
          {existingMine ? 'Update Your Review' : 'Write a Review'}
        </h3>
        {error && (
          <div role="alert" className="mb-4 flex items-center gap-2 rounded-md bg-danger/10 border border-danger/20 text-danger px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="mb-4 flex items-center gap-2 rounded-md bg-success/10 border border-success/20 text-success-dark px-4 py-3 text-sm">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <span className="block text-sm font-semibold text-text mb-2">Your Rating</span>
            <StarRating rating={rating} size="lg" interactive onRate={setRating} showValue={true} />
          </div>

          <div>
            <label htmlFor="review-title" className="block text-sm font-semibold text-text mb-1.5">
              Headline (optional)
            </label>
            <input
              id="review-title"
              type="text"
              maxLength={120}
              className="input"
              placeholder="Summarize your experience"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="review-body" className="block text-sm font-semibold text-text mb-1.5">
              Review Details
            </label>
            <textarea
              id="review-body"
              maxLength={2000}
              rows={3}
              className="input min-h-[96px]"
              placeholder="Share helpful details about quality, pricing, punctuality, or communication..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={submitting} disabled={!user}>
              {existingMine ? 'Update Review' : 'Post Review'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Reviews List */}
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-card" />
          <Skeleton className="h-28 w-full rounded-card" />
        </div>
      ) : reviews.length === 0 ? (
        <Card className="p-8 text-center text-text-muted">
          No reviews yet. Be the first to share your experience with the community!
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <Card key={review.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-text">{review.reviewer_name}</span>
                    {user?.uid === review.reviewer_id && <Badge variant="teal">Your Review</Badge>}
                    {review.is_flagged && <Badge variant="orange">Under Review</Badge>}
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <StarRating rating={review.rating} size="sm" showValue={false} />
                    <span className="text-xs text-text-muted">
                      {formatShortDate(review.updated_at ?? review.created_at)}
                    </span>
                  </div>
                </div>

                {user && user.uid !== review.reviewer_id && !review.is_flagged && (
                  <button
                    type="button"
                    disabled={flaggingId === review.id}
                    onClick={() => void handleFlag(review.id)}
                    className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-danger transition-colors cursor-pointer"
                    title="Flag review for admin moderation"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    Flag
                  </button>
                )}
              </div>

              {review.title && <h4 className="font-semibold text-text mt-2">{review.title}</h4>}
              {review.body && (
                <p className="text-sm text-text-muted mt-1 leading-relaxed whitespace-pre-line">
                  {review.body}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
