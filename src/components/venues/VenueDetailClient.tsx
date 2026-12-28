'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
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
  Pencil,
  X,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating } from '@/components/ui/index'
import ReviewSection from '@/components/shared/ReviewSection'
import SaveShareButtons from '@/components/shared/SaveShareButtons'
import { formatVenueTypeLabel, normalizeVenue, type Venue } from '@/lib/types/domain'

export default function VenueDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const { user, profile } = useAuth()
  const [venue, setVenue] = useState<Venue | null>(null)
  const [loading, setLoading] = useState(true)

  const [editOpen, setEditOpen] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    name: '',
    address: '',
    description: '',
    max_capacity: '',
    hourly_rate: '',
    full_day_rate: '',
    pricing_notes: '',
    special_rules: '',
    contact_phone: '',
    contact_email: '',
    website_url: '',
  })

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

  const openEdit = () => {
    if (!venue) return
    setEditError(null)
    setEditForm({
      name: venue.name,
      address: venue.address,
      description: venue.description ?? '',
      max_capacity: venue.max_capacity !== null ? String(venue.max_capacity) : '',
      hourly_rate: venue.hourly_rate !== null ? String(venue.hourly_rate) : '',
      full_day_rate: venue.full_day_rate !== null ? String(venue.full_day_rate) : '',
      pricing_notes: venue.pricing_notes ?? '',
      special_rules: venue.special_rules ?? '',
      contact_phone: venue.contact_phone ?? '',
      contact_email: venue.contact_email ?? '',
      website_url: venue.website_url ?? '',
    })
    setEditOpen(true)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!venue) return
    if (!editForm.name.trim()) {
      setEditError('Venue name is required.')
      return
    }
    setSavingEdit(true)
    setEditError(null)
    try {
      await updateDoc(doc(db, 'venues', venue.id), {
        name: editForm.name.trim(),
        address: editForm.address.trim(),
        description: editForm.description.trim() || null,
        max_capacity: editForm.max_capacity ? Number(editForm.max_capacity) : null,
        hourly_rate: editForm.hourly_rate ? Number(editForm.hourly_rate) : null,
        full_day_rate: editForm.full_day_rate ? Number(editForm.full_day_rate) : null,
        pricing_notes: editForm.pricing_notes.trim() || null,
        special_rules: editForm.special_rules.trim() || null,
        contact_phone: editForm.contact_phone.trim() || null,
        contact_email: editForm.contact_email.trim() || null,
        website_url: editForm.website_url.trim() || null,
        updated_at: new Date().toISOString(),
      })
      setEditOpen(false)
      await load()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update venue.')
    } finally {
      setSavingEdit(false)
    }
  }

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

  const canEdit = Boolean(user && (user.uid === venue.submitted_by || profile?.is_admin))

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/venues"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Venues
        </Link>
        <SaveShareButtons
          id={venue.id}
          type="venue"
          title={venue.name}
          subtitle={`${formatVenueTypeLabel(venue.venue_type)} · ${venue.city}`}
          href={`/venues/${venue.id}`}
        />
      </div>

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
            <Badge variant="teal" className="bg-[#090A14]/85 backdrop-blur-md border-white/15 text-violet-200">
              {venue.city}
            </Badge>
            {venue.admin_verified ? (
              <Badge variant="green" icon={<ShieldCheck className="w-3 h-3" />} className="bg-[#090A14]/85 backdrop-blur-md">
                Admin Verified
              </Badge>
            ) : (
              <Badge variant="orange" icon={<Clock className="w-3 h-3" />} className="bg-[#090A14]/85 backdrop-blur-md">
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

            <div className="flex flex-wrap gap-2 self-start">
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="w-3.5 h-3.5" />}
                  onClick={openEdit}
                >
                  Edit Venue
                </Button>
              )}
              {venue.website_url && (
                <a
                  href={venue.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline text-sm"
                >
                  Visit Website
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>

          {venue.description && (
            <p className="text-text-muted leading-relaxed mb-6 whitespace-pre-line">
              {venue.description}
            </p>
          )}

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

          <div className="border-t border-white/[0.08] pt-6 mb-6">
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
            <div className="border-t border-white/[0.08] pt-6 flex flex-wrap gap-4 text-sm">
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

      {editOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Venue"
        >
          <div className="bg-surface rounded-xl shadow-elevated max-w-xl w-full max-h-[90dvh] overflow-y-auto">
            <div className="bg-gradient-teal px-5 py-4 text-white flex items-center justify-between sticky top-0">
              <h3 className="font-heading font-bold text-lg text-white">Edit Venue</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 rounded hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              {editError && (
                <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-md px-3 py-2 text-sm">
                  {editError}
                </div>
              )}
              <div>
                <label htmlFor="ev-name" className="block text-sm font-semibold text-text mb-1">
                  Venue Name
                </label>
                <input
                  id="ev-name"
                  name="name"
                  type="text"
                  className="input"
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label htmlFor="ev-addr" className="block text-sm font-semibold text-text mb-1">
                  Address
                </label>
                <input
                  id="ev-addr"
                  name="address"
                  type="text"
                  className="input"
                  value={editForm.address}
                  onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ev-cap" className="block text-sm font-semibold text-text mb-1">
                    Max Capacity
                  </label>
                  <input
                    id="ev-cap"
                    name="max_capacity"
                    type="number"
                    min="1"
                    className="input"
                    value={editForm.max_capacity}
                    onChange={(e) => setEditForm((p) => ({ ...p, max_capacity: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="ev-hr" className="block text-sm font-semibold text-text mb-1">
                    Hourly ($)
                  </label>
                  <input
                    id="ev-hr"
                    name="hourly_rate"
                    type="number"
                    min="0"
                    className="input"
                    value={editForm.hourly_rate}
                    onChange={(e) => setEditForm((p) => ({ ...p, hourly_rate: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="ev-day" className="block text-sm font-semibold text-text mb-1">
                    Full Day ($)
                  </label>
                  <input
                    id="ev-day"
                    name="full_day_rate"
                    type="number"
                    min="0"
                    className="input"
                    value={editForm.full_day_rate}
                    onChange={(e) => setEditForm((p) => ({ ...p, full_day_rate: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ev-desc" className="block text-sm font-semibold text-text mb-1">
                  Description
                </label>
                <textarea
                  id="ev-desc"
                  name="description"
                  rows={3}
                  className="input"
                  value={editForm.description}
                  onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="ev-pricing" className="block text-sm font-semibold text-text mb-1">
                  Pricing Notes
                </label>
                <input
                  id="ev-pricing"
                  name="pricing_notes"
                  type="text"
                  className="input"
                  value={editForm.pricing_notes}
                  onChange={(e) => setEditForm((p) => ({ ...p, pricing_notes: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="ev-rules" className="block text-sm font-semibold text-text mb-1">
                  Special Rules
                </label>
                <textarea
                  id="ev-rules"
                  name="special_rules"
                  rows={2}
                  className="input"
                  value={editForm.special_rules}
                  onChange={(e) => setEditForm((p) => ({ ...p, special_rules: e.target.value }))}
                />
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  id="ev-phone"
                  name="contact_phone"
                  type="tel"
                  className="input"
                  placeholder="Phone"
                  value={editForm.contact_phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, contact_phone: e.target.value }))}
                />
                <input
                  id="ev-email"
                  name="contact_email"
                  type="email"
                  className="input"
                  placeholder="Email"
                  value={editForm.contact_email}
                  onChange={(e) => setEditForm((p) => ({ ...p, contact_email: e.target.value }))}
                />
                <input
                  id="ev-web"
                  name="website_url"
                  type="url"
                  className="input"
                  placeholder="https://..."
                  value={editForm.website_url}
                  onChange={(e) => setEditForm((p) => ({ ...p, website_url: e.target.value }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={savingEdit}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
