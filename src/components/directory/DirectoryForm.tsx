'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { addDoc, collection } from 'firebase/firestore'
import { Briefcase, PlusCircle, CheckCircle } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/index'
import { HALTON_TOWNS, TRADE_CATEGORIES, type TradeCategory } from '@/lib/types/domain'

export default function DirectoryForm() {
  const router = useRouter()
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedGuest, setSubmittedGuest] = useState(false)

  const [formData, setFormData] = useState({
    added_by_name: '',
    business_name: '',
    category: 'plumber' as TradeCategory,
    description: '',
    service_area: ['Milton'] as string[],
    years_experience: '',
    license_number: '',
    insurance_verified: false,
    diagnostic_fee: '',
    hourly_rate: '',
    speaks_telugu: true,
    emergency_24_7: false,
  })

  const toggleArea = (town: string) => {
    setFormData((prev) => ({
      ...prev,
      service_area: prev.service_area.includes(town)
        ? prev.service_area.filter((t) => t !== town)
        : [...prev.service_area, town],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (!user) throw new Error('You must be signed in to list a service.')
      if (!formData.business_name.trim()) throw new Error('Please enter a business or service name.')
      if (formData.service_area.length === 0) throw new Error('Please select at least one service area.')

      const resolvedAddedBy =
        formData.added_by_name.trim() ||
        profile?.display_name?.trim() ||
        user.displayName?.trim() ||
        (user.email ? user.email.split('@')[0] : null) ||
        (user.isAnonymous ? 'Guest Contributor' : 'Community Member')

      const now = new Date().toISOString()
      const docRef = await addDoc(collection(db, 'tradespeople'), {
        profile_id: user.uid,
        added_by_name: resolvedAddedBy,
        business_name: formData.business_name.trim(),
        category: formData.category,
        description: formData.description.trim(),
        service_area: formData.service_area,
        years_experience: formData.years_experience ? Number(formData.years_experience) : null,
        license_number: formData.license_number.trim() || null,
        insurance_verified: formData.insurance_verified,
        diagnostic_fee: formData.diagnostic_fee ? Number(formData.diagnostic_fee) : null,
        hourly_rate: formData.hourly_rate ? Number(formData.hourly_rate) : null,
        speaks_telugu: formData.speaks_telugu,
        emergency_24_7: formData.emergency_24_7,
        community_vouched: false,
        avg_rating: 0,
        total_reviews: 0,
        is_active: true,
        created_at: now,
        updated_at: now,
      })

      if (user.isAnonymous) {
        setSubmittedGuest(true)
        return
      }

      router.push(`/directory/${docRef.id}`)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to submit service.')
    } finally {
      setLoading(false)
    }
  }

  if (submittedGuest) {
    return (
      <Card className="max-w-xl mx-auto p-8 text-center">
        <CheckCircle className="w-14 h-14 text-emerald-400 mx-auto mb-4" />
        <h2 className="font-heading text-2xl font-bold text-text mb-2">Service Added!</h2>
        <p className="text-text-muted mb-6">
          Thank you for adding <strong className="text-text">{formData.business_name}</strong> to the
          TFC Community Directory. Sign in with Google, Email, or Phone to browse and search all listings.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              setSubmittedGuest(false)
              setFormData((p) => ({ ...p, business_name: '', description: '' }))
            }}
          >
            Add Another Service
          </Button>
          <Button variant="primary" onClick={() => router.push('/login')}>
            Sign In to Browse Directory
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <Briefcase className="w-6 h-6 text-primary-dark" />
          </div>
          <div>
            <h2 className="text-xl font-heading font-bold text-text">Service Details</h2>
            <p className="text-sm text-text-muted">
              Publishing as{' '}
              <strong className="text-text">
                {formData.added_by_name.trim() ||
                  profile?.display_name ||
                  (user?.isAnonymous ? 'Guest Contributor' : 'Member')}
              </strong>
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
            <label htmlFor="added_by_name" className="block text-sm font-semibold text-text mb-1.5">
              Added By (Your Name)
            </label>
            <input
              id="added_by_name"
              type="text"
              className="input"
              value={formData.added_by_name}
              onChange={(e) => setFormData((p) => ({ ...p, added_by_name: e.target.value }))}
              placeholder={
                profile?.display_name ||
                (user?.isAnonymous ? 'Enter your name (optional — defaults to Guest Contributor)' : 'Your name shown on the listing')
              }
              maxLength={100}
            />
            <p className="text-xs text-text-muted mt-1">
              Shown publicly as &ldquo;Added by&rdquo; so members know who recommended this tradesperson.
            </p>
          </div>

          <div>
            <label htmlFor="business_name" className="block text-sm font-semibold text-text mb-1.5">
              Business / Service Name
            </label>
            <input
              id="business_name"
              type="text"
              className="input"
              value={formData.business_name}
              onChange={(e) => setFormData((p) => ({ ...p, business_name: e.target.value }))}
              placeholder="e.g. Sri Venkateswara Plumbing"
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="category" className="block text-sm font-semibold text-text mb-1.5">
                Trade Category
              </label>
              <select
                id="category"
                className="input"
                value={formData.category}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, category: e.target.value as TradeCategory }))
                }
              >
                {TRADE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="years_experience" className="block text-sm font-semibold text-text mb-1.5">
                Years of Experience
              </label>
              <input
                id="years_experience"
                type="number"
                min="0"
                max="70"
                className="input"
                placeholder="e.g. 8"
                value={formData.years_experience}
                onChange={(e) => setFormData((p) => ({ ...p, years_experience: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="diagnostic_fee" className="block text-sm font-semibold text-text mb-1.5">
                Diagnostic Fee ($)
              </label>
              <input
                id="diagnostic_fee"
                type="number"
                min="0"
                step="0.01"
                className="input"
                placeholder="e.g. 120"
                value={formData.diagnostic_fee}
                onChange={(e) => setFormData((p) => ({ ...p, diagnostic_fee: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="hourly_rate" className="block text-sm font-semibold text-text mb-1.5">
                Hourly Rate ($)
              </label>
              <input
                id="hourly_rate"
                type="number"
                min="0"
                step="0.01"
                className="input"
                placeholder="e.g. 95"
                value={formData.hourly_rate}
                onChange={(e) => setFormData((p) => ({ ...p, hourly_rate: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="license_number" className="block text-sm font-semibold text-text mb-1.5">
                License # (optional)
              </label>
              <input
                id="license_number"
                type="text"
                className="input"
                placeholder="e.g. ESA / TSSA"
                value={formData.license_number}
                onChange={(e) => setFormData((p) => ({ ...p, license_number: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-text mb-2">Service Areas</span>
            <div className="flex flex-wrap gap-3">
              {HALTON_TOWNS.map((town) => (
                <label key={town.value} className="inline-flex items-center gap-2 text-sm text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.service_area.includes(town.value)}
                    onChange={() => toggleArea(town.value)}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  {town.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-text mb-1.5">
              Description
            </label>
            <textarea
              id="description"
              className="input min-h-[110px]"
              maxLength={1000}
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe your services, specialties, warranty, and typical response times..."
              required
            />
          </div>

          <div className="space-y-3 pt-1">
            <label className="flex items-center gap-2 text-sm text-text font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={formData.speaks_telugu}
                onChange={(e) => setFormData((p) => ({ ...p, speaks_telugu: e.target.checked }))}
                className="w-4 h-4 accent-secondary rounded"
              />
              Fluent in Telugu
            </label>
            <label className="flex items-center gap-2 text-sm text-text font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={formData.emergency_24_7}
                onChange={(e) => setFormData((p) => ({ ...p, emergency_24_7: e.target.checked }))}
                className="w-4 h-4 accent-danger rounded"
              />
              Available for 24/7 Emergencies
            </label>
            <label className="flex items-center gap-2 text-sm text-text font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={formData.insurance_verified}
                onChange={(e) => setFormData((p) => ({ ...p, insurance_verified: e.target.checked }))}
                className="w-4 h-4 accent-success rounded"
              />
              Carry General Liability Insurance
            </label>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push('/directory')}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              leftIcon={<PlusCircle className="w-4 h-4" />}
            >
              Publish Service
            </Button>
          </div>
        </form>
      </div>
    </Card>
  )
}
