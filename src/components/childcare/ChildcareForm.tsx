'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { addDoc, collection } from 'firebase/firestore'
import { Baby, PlusCircle, ShieldCheck, CheckCircle } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/index'
import {
  AGE_GROUPS,
  COMMON_LANGUAGES,
  PROVIDER_TYPES,
  WEEK_DAYS,
  type ChildcareType,
} from '@/lib/types/domain'

export default function ChildcareForm() {
  const router = useRouter()
  const { user, profile } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedGuest, setSubmittedGuest] = useState(false)

  const isVscApproved = profile?.vsc_status === 'approved'

  const [formData, setFormData] = useState({
    provider_type: 'babysitter' as ChildcareType,
    years_experience: '2',
    languages_spoken: ['Telugu', 'English'] as string[],
    age_groups_served: ['Toddler (1-3)', 'Preschool (3-5)'] as string[],
    max_children: '2',
    hourly_rate: '',
    is_volunteer: false,
    available_days: ['Sat', 'Sun'] as string[],
    available_hours: '9:00 AM – 6:00 PM',
    pure_vegetarian: false,
    peanut_free: true,
    first_aid_certified: false,
    cpr_certified: false,
    emergency_available: false,
    other_dietary_notes: '',
    description: '',
  })

  const toggleItem = (field: 'languages_spoken' | 'age_groups_served' | 'available_days', value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((x) => x !== value)
        : [...prev[field], value],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (!user) throw new Error('You must be signed in to list as a childcare provider.')
      if (formData.languages_spoken.length === 0) throw new Error('Please select at least one language.')

      const now = new Date().toISOString()
      const ref = await addDoc(collection(db, 'childcare_providers'), {
        profile_id: user.uid,
        provider_type: formData.provider_type,
        years_experience: formData.years_experience ? Number(formData.years_experience) : 0,
        languages_spoken: formData.languages_spoken,
        age_groups_served: formData.age_groups_served,
        max_children: formData.max_children ? Number(formData.max_children) : 2,
        hourly_rate: formData.is_volunteer || !formData.hourly_rate ? null : Number(formData.hourly_rate),
        is_volunteer: formData.is_volunteer,
        available_days: formData.available_days,
        available_hours: formData.available_hours.trim() || null,
        pure_vegetarian: formData.pure_vegetarian,
        peanut_free: formData.peanut_free,
        first_aid_certified: formData.first_aid_certified,
        cpr_certified: formData.cpr_certified,
        emergency_available: formData.emergency_available,
        other_dietary_notes: formData.other_dietary_notes.trim() || null,
        description: formData.description.trim() || null,
        // VSC badge CANNOT be self-declared — derived strictly from admin-approved profile status
        vsc_verified: isVscApproved,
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

      router.push(`/childcare/${ref.id}`)
      router.refresh()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to submit childcare profile.')
    } finally {
      setLoading(false)
    }
  }

  if (submittedGuest) {
    return (
      <Card className="max-w-xl mx-auto p-8 text-center">
        <CheckCircle className="w-14 h-14 text-emerald-400 mx-auto mb-4" />
        <h2 className="font-heading text-2xl font-bold text-text mb-2">Childcare Listing Added!</h2>
        <p className="text-text-muted mb-6">
          Thank you for contributing to the TFC Community Portal. Sign in with Google, Email, or Phone to browse listings or apply for VSC verification.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              setSubmittedGuest(false)
              setFormData((p) => ({ ...p, description: '' }))
            }}
          >
            Add Another Listing
          </Button>
          <Button variant="primary" onClick={() => router.push('/login')}>
            Sign In for Full Access
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="max-w-3xl mx-auto">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <Baby className="w-6 h-6 text-primary-dark" />
          </div>
          <div>
            <h2 className="text-xl font-heading font-bold text-text">Provider Details</h2>
            <p className="text-sm text-text-muted">Offer trusted childcare services to community families.</p>
          </div>
        </div>

        {/* Admin-controlled VSC Status notice */}
        <div className="mb-6 rounded-lg border border-success/20 bg-success-light p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="flex items-center gap-2 font-semibold text-success-dark">
                VSC Verification Status
                <Badge variant={isVscApproved ? 'green' : 'orange'}>
                  {isVscApproved
                    ? 'Approved'
                    : profile?.vsc_status === 'pending'
                      ? 'Pending Admin Review'
                      : 'Not Yet Verified'}
                </Badge>
              </div>
              <p className="text-text-muted text-xs mt-1">
                For child safety, the VSC Verified badge is granted only after an administrator verifies your HRPS Vulnerable Sector Check.
              </p>
            </div>
          </div>
          {!isVscApproved && (
            <Link href="/profile#vsc" className="text-xs font-semibold text-secondary underline whitespace-nowrap">
              Submit VSC in Profile →
            </Link>
          )}
        </div>

        {error && (
          <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-md p-3 text-sm mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="provider_type" className="block text-sm font-semibold text-text mb-1.5">
                Provider Type
              </label>
              <select
                id="provider_type"
                className="input"
                value={formData.provider_type}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, provider_type: e.target.value as ChildcareType }))
                }
              >
                {PROVIDER_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="years_experience" className="block text-sm font-semibold text-text mb-1.5">
                Years Experience
              </label>
              <input
                id="years_experience"
                type="number"
                min="0"
                max="60"
                className="input"
                value={formData.years_experience}
                onChange={(e) => setFormData((p) => ({ ...p, years_experience: e.target.value }))}
                required
              />
            </div>

            <div>
              <label htmlFor="max_children" className="block text-sm font-semibold text-text mb-1.5">
                Max Children
              </label>
              <input
                id="max_children"
                type="number"
                min="1"
                max="15"
                className="input"
                value={formData.max_children}
                onChange={(e) => setFormData((p) => ({ ...p, max_children: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="hourly_rate" className="block text-sm font-semibold text-text mb-1.5">
                Hourly Rate ($)
              </label>
              <input
                id="hourly_rate"
                type="number"
                min="0"
                step="0.5"
                disabled={formData.is_volunteer}
                className="input"
                placeholder="e.g. 22"
                value={formData.hourly_rate}
                onChange={(e) => setFormData((p) => ({ ...p, hourly_rate: e.target.value }))}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-text font-medium pb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.is_volunteer}
                onChange={(e) => setFormData((p) => ({ ...p, is_volunteer: e.target.checked }))}
                className="w-4 h-4 accent-secondary rounded"
              />
              Volunteer / Co-op Time-Banking Only
            </label>
          </div>

          <div>
            <span className="block text-sm font-semibold text-text mb-2">Languages Spoken</span>
            <div className="flex flex-wrap gap-3">
              {COMMON_LANGUAGES.map((lang) => (
                <label key={lang} className="inline-flex items-center gap-2 text-sm text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.languages_spoken.includes(lang)}
                    onChange={() => toggleItem('languages_spoken', lang)}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  {lang}
                </label>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-text mb-2">Age Groups Served</span>
            <div className="flex flex-wrap gap-3">
              {AGE_GROUPS.map((grp) => (
                <label key={grp} className="inline-flex items-center gap-2 text-sm text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.age_groups_served.includes(grp)}
                    onChange={() => toggleItem('age_groups_served', grp)}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  {grp}
                </label>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-sm font-semibold text-text mb-2">Available Days</span>
              <div className="flex flex-wrap gap-2">
                {WEEK_DAYS.map((day) => {
                  const selected = formData.available_days.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleItem('available_days', day)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-secondary text-white border-secondary'
                          : 'bg-surface text-text-muted border-white/[0.12] hover:border-secondary'
                      }`}
                    >
                      {day}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <label htmlFor="available_hours" className="block text-sm font-semibold text-text mb-1.5">
                Typical Hours
              </label>
              <input
                id="available_hours"
                type="text"
                className="input"
                placeholder="e.g. Weekdays 3 PM – 7 PM"
                value={formData.available_hours}
                onChange={(e) => setFormData((p) => ({ ...p, available_hours: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-text mb-1.5">
              About Your Care &amp; Approach
            </label>
            <textarea
              id="description"
              className="input min-h-[100px]"
              maxLength={1000}
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
              placeholder="Do NOT include children's names or exact home addresses."
            />
          </div>

          <div>
            <label htmlFor="other_dietary_notes" className="block text-sm font-semibold text-text mb-1.5">
              Dietary / Household Notes (optional)
            </label>
            <input
              id="other_dietary_notes"
              type="text"
              className="input"
              maxLength={500}
              placeholder="e.g. Smoke-free, no pets, eggless snacks available"
              value={formData.other_dietary_notes}
              onChange={(e) => setFormData((p) => ({ ...p, other_dietary_notes: e.target.value }))}
            />
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="font-semibold text-text text-sm">Certifications &amp; Environment</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                ['first_aid_certified', 'First Aid Certified'],
                ['cpr_certified', 'CPR Certified'],
                ['pure_vegetarian', 'Pure Vegetarian Environment'],
                ['peanut_free', 'Peanut-Free Household'],
                ['emergency_available', 'Available for Emergency / Drop-in Care'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm text-text font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData[key as keyof typeof formData])}
                    onChange={(e) => setFormData((p) => ({ ...p, [key]: e.target.checked }))}
                    className="w-4 h-4 accent-primary rounded"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push('/childcare')}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              leftIcon={<PlusCircle className="w-4 h-4" />}
            >
              Publish Profile
            </Button>
          </div>
        </form>
      </div>
    </Card>
  )
}
