'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { addDoc, collection } from 'firebase/firestore'
import { Building2, PlusCircle, CheckCircle } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/index'
import { VENUE_CITIES, VENUE_TYPES, type VenueType } from '@/lib/types/domain'

export default function VenueForm() {
  const router = useRouter()
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    address: '',
    city: 'Milton',
    venue_type: 'community_hall' as VenueType,
    max_capacity: '150',
    parking_capacity: '',
    hourly_rate: '',
    full_day_rate: '',
    deposit_required: '',
    pricing_notes: '',
    noise_curfew: '23:00',
    special_rules: '',
    contact_phone: '',
    contact_email: '',
    website_url: '',
    dedicated_veg_kitchen: false,
    vegetarian_kitchen: false,
    external_catering_allowed: false,
    alcohol_allowed: false,
    fire_permit_available: false,
    accessibility_compliant: true,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (!user) throw new Error('You must be signed in to suggest a venue.')
      if (!formData.name.trim()) throw new Error('Please enter a venue name.')
      if (!formData.address.trim()) throw new Error('Please enter the street address.')

      const now = new Date().toISOString()
      await addDoc(collection(db, 'venues'), {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        address: formData.address.trim(),
        city: formData.city,
        venue_type: formData.venue_type,
        max_capacity: formData.max_capacity ? Number(formData.max_capacity) : null,
        parking_capacity: formData.parking_capacity ? Number(formData.parking_capacity) : null,
        hourly_rate: formData.hourly_rate ? Number(formData.hourly_rate) : null,
        full_day_rate: formData.full_day_rate ? Number(formData.full_day_rate) : null,
        deposit_required: formData.deposit_required ? Number(formData.deposit_required) : null,
        pricing_notes: formData.pricing_notes.trim() || null,
        noise_curfew: formData.noise_curfew || null,
        special_rules: formData.special_rules.trim() || null,
        contact_phone: formData.contact_phone.trim() || null,
        contact_email: formData.contact_email.trim() || null,
        website_url: formData.website_url.trim() || null,
        photo_urls: [],
        dedicated_veg_kitchen: formData.dedicated_veg_kitchen,
        vegetarian_kitchen: formData.vegetarian_kitchen || formData.dedicated_veg_kitchen,
        external_catering_allowed: formData.external_catering_allowed,
        alcohol_allowed: formData.alcohol_allowed,
        fire_permit_available: formData.fire_permit_available,
        accessibility_compliant: formData.accessibility_compliant,
        avg_rating: 0,
        total_reviews: 0,
        is_active: true,
        admin_verified: false,
        submitted_by: user.uid,
        created_at: now,
        updated_at: now,
      })

      setSubmitted(true)
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to submit venue.')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <Card className="max-w-xl mx-auto p-8 text-center">
        <CheckCircle className="w-14 h-14 text-success mx-auto mb-4" />
        <h2 className="font-heading text-2xl font-bold text-text mb-2">Venue Submitted for Review</h2>
        <p className="text-text-muted mb-6">
          Thank you for contributing to the community directory! An administrator will verify{' '}
          <strong className="text-text">{formData.name}</strong> before it appears publicly.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {user?.isAnonymous ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setSubmitted(false)
                  setFormData((p) => ({ ...p, name: '', address: '', description: '' }))
                }}
              >
                Add Another Venue
              </Button>
              <Button variant="primary" onClick={() => router.push('/login')}>
                Sign In to Browse Venues
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => router.push('/venues')}>
              Back to Venues
            </Button>
          )}
        </div>
      </Card>
    )
  }

  return (
    <Card className="max-w-3xl mx-auto">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <Building2 className="w-6 h-6 text-primary-dark" />
          </div>
          <div>
            <h2 className="text-xl font-heading font-bold text-text">Venue Details</h2>
            <p className="text-sm text-text-muted">
              New venues are reviewed by an admin before appearing in the public directory.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-md p-3 text-sm mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="name" className="block text-sm font-semibold text-text mb-1.5">
              Venue Name
            </label>
            <input
              id="name"
              type="text"
              className="input"
              value={formData.name}
              onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Milton Sports Centre — Banquet Room"
              required
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="address" className="block text-sm font-semibold text-text mb-1.5">
                Street Address
              </label>
              <input
                id="address"
                type="text"
                className="input"
                value={formData.address}
                onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                placeholder="605 Santa Maria Blvd, Milton, ON"
                required
              />
            </div>
            <div>
              <label htmlFor="city" className="block text-sm font-semibold text-text mb-1.5">
                City
              </label>
              <select
                id="city"
                className="input"
                value={formData.city}
                onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))}
              >
                {VENUE_CITIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="venue_type" className="block text-sm font-semibold text-text mb-1.5">
                Venue Type
              </label>
              <select
                id="venue_type"
                className="input"
                value={formData.venue_type}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, venue_type: e.target.value as VenueType }))
                }
              >
                {VENUE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="max_capacity" className="block text-sm font-semibold text-text mb-1.5">
                Max Capacity
              </label>
              <input
                id="max_capacity"
                type="number"
                min="1"
                className="input"
                value={formData.max_capacity}
                onChange={(e) => setFormData((p) => ({ ...p, max_capacity: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="parking_capacity" className="block text-sm font-semibold text-text mb-1.5">
                Parking Spots
              </label>
              <input
                id="parking_capacity"
                type="number"
                min="0"
                className="input"
                placeholder="e.g. 120"
                value={formData.parking_capacity}
                onChange={(e) => setFormData((p) => ({ ...p, parking_capacity: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="hourly_rate" className="block text-sm font-semibold text-text mb-1.5">
                Hourly Rate ($)
              </label>
              <input
                id="hourly_rate"
                type="number"
                min="0"
                className="input"
                placeholder="e.g. 150"
                value={formData.hourly_rate}
                onChange={(e) => setFormData((p) => ({ ...p, hourly_rate: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="full_day_rate" className="block text-sm font-semibold text-text mb-1.5">
                Full Day Rate ($)
              </label>
              <input
                id="full_day_rate"
                type="number"
                min="0"
                className="input"
                placeholder="e.g. 1100"
                value={formData.full_day_rate}
                onChange={(e) => setFormData((p) => ({ ...p, full_day_rate: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="deposit_required" className="block text-sm font-semibold text-text mb-1.5">
                Deposit ($)
              </label>
              <input
                id="deposit_required"
                type="number"
                min="0"
                className="input"
                placeholder="e.g. 300"
                value={formData.deposit_required}
                onChange={(e) => setFormData((p) => ({ ...p, deposit_required: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-text mb-1.5">
              Description
            </label>
            <textarea
              id="description"
              className="input min-h-[96px]"
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe the hall, stage/AV setup, kitchen facilities..."
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pricing_notes" className="block text-sm font-semibold text-text mb-1.5">
                Pricing Notes (optional)
              </label>
              <input
                id="pricing_notes"
                type="text"
                className="input"
                placeholder="e.g. Weekday $600 | Weekend $1,100"
                value={formData.pricing_notes}
                onChange={(e) => setFormData((p) => ({ ...p, pricing_notes: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="noise_curfew" className="block text-sm font-semibold text-text mb-1.5">
                Noise Curfew
              </label>
              <input
                id="noise_curfew"
                type="time"
                className="input"
                value={formData.noise_curfew}
                onChange={(e) => setFormData((p) => ({ ...p, noise_curfew: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor="special_rules" className="block text-sm font-semibold text-text mb-1.5">
              Cultural &amp; Event Rules (optional)
            </label>
            <textarea
              id="special_rules"
              className="input min-h-[80px]"
              value={formData.special_rules}
              onChange={(e) => setFormData((p) => ({ ...p, special_rules: e.target.value }))}
              placeholder="e.g. Diyas/garlands allowed, open-flame rules, caterer food-handler cert..."
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="contact_phone" className="block text-sm font-semibold text-text mb-1.5">
                Venue Phone
              </label>
              <input
                id="contact_phone"
                type="tel"
                className="input"
                placeholder="(905) 555-0199"
                value={formData.contact_phone}
                onChange={(e) => setFormData((p) => ({ ...p, contact_phone: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="contact_email" className="block text-sm font-semibold text-text mb-1.5">
                Venue Email
              </label>
              <input
                id="contact_email"
                type="email"
                className="input"
                placeholder="bookings@venue.ca"
                value={formData.contact_email}
                onChange={(e) => setFormData((p) => ({ ...p, contact_email: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="website_url" className="block text-sm font-semibold text-text mb-1.5">
                Website URL
              </label>
              <input
                id="website_url"
                type="url"
                className="input"
                placeholder="https://..."
                value={formData.website_url}
                onChange={(e) => setFormData((p) => ({ ...p, website_url: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {[
              ['dedicated_veg_kitchen', 'Dedicated Pure Vegetarian Kitchen'],
              ['vegetarian_kitchen', 'Vegetarian-Friendly Kitchen Setup'],
              ['external_catering_allowed', 'External South Asian Catering Allowed'],
              ['alcohol_allowed', 'Alcohol Allowed (with permit)'],
              ['fire_permit_available', 'Fire Permit Available (havan/homa)'],
              ['accessibility_compliant', 'Wheelchair Accessible'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-text font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(formData[key as keyof typeof formData])}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, [key]: e.target.checked }))
                  }
                  className="w-4 h-4 accent-secondary rounded"
                />
                {label}
              </label>
            ))}
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push('/venues')}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              leftIcon={<PlusCircle className="w-4 h-4" />}
            >
              Submit Venue
            </Button>
          </div>
        </form>
      </div>
    </Card>
  )
}
