'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { doc, getDoc } from 'firebase/firestore'
import {
  ArrowLeft,
  MapPin,
  Users,
  Car,
  Clock,
  CheckCircle,
  XCircle,
  Phone,
  Mail,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating } from '@/components/ui/index'
import ReviewSection from '@/components/shared/ReviewSection'
import { formatVenueTypeLabel, normalizeVenue, type Venue } from '@/lib/types/domain'

export default function VenueDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const [venue, setVenue] = useState<Venue | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await getDoc(doc(db, 'venues', id))
      if (!snap.exists()) {
        setVenue(null)
        return
      }
      setVenue(normalizeVenue(snap.id, snap.data()))
    } catch (err) {
      console.error('Failed to load venue detail:', err)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    const t = setTimeout(() => {
      void load()
    }, 0)
    return () => clearTimeout(t)
  }, [load])

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    )
  }

  if (!venue) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-text mb-3">Venue Not Found</h1>
        <p className="text-text-muted mb-6">This venue may be awaiting approval or has been removed.</p>
        <Button variant="outline" onClick={() => router.push('/venues')}>
          Back to Venues
        </Button>
      </div>
    )
  }

  const checklist = [
    { label: 'Dedicated Pure Vegetarian Kitchen', ok: venue.dedicated_veg_kitchen },
    { label: 'Vegetarian-Friendly Kitchen Setup', ok: venue.vegetarian_kitchen },
    { label: 'External South Asian Catering Allowed', ok: venue.external_catering_allowed },
    { label: 'Alcohol Permitted (with permit)', ok: venue.alcohol_allowed },
    { label: 'Fire Permit Available (havan/homa)', ok: venue.fire_permit_available },
    { label: 'Wheelchair Accessible', ok: venue.accessibility_compliant },
  ]

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      <Link
        href="/venues"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Venues
      </Link>

      <Card className="overflow-hidden">
        <div className="aspect-[21/8] bg-gradient-teal relative flex items-center justify-center">
          {venue.photo_urls.length > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={venue.photo_urls[0]}
              alt={venue.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <MapPin className="w-16 h-16 text-white/40" aria-hidden="true" />
          )}
          <div className="absolute top-4 left-4 flex gap-2">
            <Badge variant="teal" className="bg-white/95 text-secondary border-none">
              {venue.city}
            </Badge>
            {venue.admin_verified ? (
              <Badge variant="green" icon={<ShieldCheck className="w-3 h-3" />} className="bg-white/95">
                Admin Verified
              </Badge>
            ) : (
              <Badge variant="orange" icon={<Clock className="w-3 h-3" />} className="bg-white/95">
                Pending Verification
              </Badge>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold text-text">
                {venue.name}
              </h1>
              <p className="text-text-muted mt-1">
                {formatVenueTypeLabel(venue.venue_type)} · {venue.address || venue.city}
              </p>
              {venue.total_reviews > 0 && (
                <StarRating
                  rating={venue.avg_rating}
                  reviewCount={venue.total_reviews}
                  size="md"
                  className="mt-2"
                />
              )}
            </div>

            {venue.website_url && (
              <a
                href={venue.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline text-sm self-start"
              >
                Visit Website
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>

          {venue.description && (
            <p className="text-text-muted leading-relaxed mb-6 whitespace-pre-line">
              {venue.description}
            </p>
          )}

          {/* Key Specs */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-bg rounded-lg p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
                <Users className="w-3.5 h-3.5 text-secondary" /> Capacity
              </div>
              <p className="font-semibold text-text">
                {venue.max_capacity ? `Up to ${venue.max_capacity} guests` : 'Contact venue'}
              </p>
            </div>
            <div className="bg-bg rounded-lg p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
                <Car className="w-3.5 h-3.5 text-secondary" /> Parking
              </div>
              <p className="font-semibold text-text">
                {venue.parking_capacity ? `${venue.parking_capacity} spots` : 'Not specified'}
              </p>
            </div>
            <div className="bg-bg rounded-lg p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
                <Clock className="w-3.5 h-3.5 text-secondary" /> Noise Curfew
              </div>
              <p className="font-semibold text-text">{venue.noise_curfew || 'Not specified'}</p>
            </div>
            <div className="bg-bg rounded-lg p-4">
              <div className="text-xs font-semibold text-text-muted uppercase mb-1">Rates</div>
              <p className="font-semibold text-text">
                {venue.full_day_rate
                  ? `$${venue.full_day_rate}/day`
                  : venue.hourly_rate
                    ? `$${venue.hourly_rate}/hr`
                    : 'Contact venue'}
              </p>
              {venue.deposit_required && (
                <p className="text-xs text-text-muted">Deposit: ${venue.deposit_required}</p>
              )}
            </div>
          </div>

          {venue.pricing_notes && (
            <div className="bg-secondary-50 border border-secondary-100 rounded-lg p-4 mb-6 text-sm text-secondary">
              <strong>Pricing Notes:</strong> {venue.pricing_notes}
            </div>
          )}

          {/* South Asian Event Checklist */}
          <div className="border-t border-gray-100 pt-6 mb-6">
            <h2 className="font-heading font-bold text-lg text-text mb-4">
              Event &amp; Cultural Amenities Checklist
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {checklist.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2.5 text-sm p-2.5 rounded-lg bg-bg"
                >
                  {item.ok ? (
                    <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  )}
                  <span className={item.ok ? 'text-text font-medium' : 'text-text-muted'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {venue.special_rules && (
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 mb-6 text-sm text-text">
              <strong className="text-primary-dark">Important Rules:</strong>{' '}
              <span className="whitespace-pre-line">{venue.special_rules}</span>
            </div>
          )}

          {(venue.contact_phone || venue.contact_email) && (
            <div className="border-t border-gray-100 pt-6 flex flex-wrap gap-4 text-sm">
              {venue.contact_phone && (
                <a
                  href={`tel:${venue.contact_phone}`}
                  className="inline-flex items-center gap-2 text-secondary font-medium hover:underline"
                >
                  <Phone className="w-4 h-4" />
                  {venue.contact_phone}
                </a>
              )}
              {venue.contact_email && (
                <a
                  href={`mailto:${venue.contact_email}`}
                  className="inline-flex items-center gap-2 text-secondary font-medium hover:underline"
                >
                  <Mail className="w-4 h-4" />
                  {venue.contact_email}
                </a>
              )}
            </div>
          )}
        </div>
      </Card>

      <ReviewSection
        entityCollection="venues"
        reviewsCollection="venue_reviews"
        entityIdField="venue_id"
        entityId={venue.id}
        onRatingUpdated={(avg, count) =>
          setVenue((prev) => (prev ? { ...prev, avg_rating: avg, total_reviews: count } : prev))
        }
      />
    </div>
  )
}
