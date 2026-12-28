'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import {
  ArrowLeft,
  ShieldCheck,
  Heart,
  Clock,
  MapPin,
  Globe,
  Users,
  Power,
  Lock,
  Pencil,
  X,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating, StatusDot, VscBadge } from '@/components/ui/index'
import HandshakeButton from '@/components/shared/HandshakeButton'
import ReviewSection from '@/components/shared/ReviewSection'
import SaveShareButtons from '@/components/shared/SaveShareButtons'
import {
  PROVIDER_TYPES,
  WEEK_DAYS,
  formatProviderTypeLabel,
  normalizeChildcareProvider,
  normalizeProfile,
  type ChildcareProviderWithProfile,
  type ChildcareType,
} from '@/lib/types/domain'

export default function ChildcareDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const { user, profile: myProfile } = useAuth()
  const [provider, setProvider] = useState<ChildcareProviderWithProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)

  const [editOpen, setEditOpen] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    provider_type: 'babysitter' as ChildcareType,
    years_experience: '',
    max_children: '2',
    hourly_rate: '',
    is_volunteer: false,
    available_days: [] as string[],
    available_hours: '',
    pure_vegetarian: false,
    peanut_free: true,
    cpr_certified: false,
    first_aid_certified: false,
    emergency_available: false,
    other_dietary_notes: '',
    description: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await getDoc(doc(db, 'childcare_providers', id))
      if (!snap.exists()) {
        setProvider(null)
        return
      }
      const base = normalizeChildcareProvider(snap.id, snap.data())
      let prof = null
      if (base.profile_id) {
        const pSnap = await getDoc(doc(db, 'profiles', base.profile_id)).catch(() => null)
        if (pSnap?.exists()) prof = normalizeProfile(pSnap.id, pSnap.data())
      }

      setProvider({
        ...base,
        profiles: {
          id: prof?.id ?? base.profile_id,
          display_name: prof?.display_name ?? 'Community Provider',
          location_label: prof?.location_label ?? null,
          halton_town: prof?.halton_town ?? null,
          avatar_url: prof?.avatar_url ?? null,
          availability: prof?.availability ?? 'offline',
          vsc_status: prof?.vsc_status ?? null,
          tier: prof?.tier,
        },
      })
    } catch (err) {
      console.error('Failed to load childcare provider:', err)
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
    if (!provider) return
    setEditError(null)
    setEditForm({
      provider_type: provider.provider_type,
      years_experience: provider.years_experience !== null ? String(provider.years_experience) : '',
      max_children: String(provider.max_children),
      hourly_rate: provider.hourly_rate !== null ? String(provider.hourly_rate) : '',
      is_volunteer: provider.is_volunteer,
      available_days: provider.available_days,
      available_hours: provider.available_hours ?? '',
      pure_vegetarian: provider.pure_vegetarian,
      peanut_free: provider.peanut_free,
      cpr_certified: provider.cpr_certified,
      first_aid_certified: provider.first_aid_certified,
      emergency_available: provider.emergency_available,
      other_dietary_notes: provider.other_dietary_notes ?? '',
      description: provider.description ?? '',
    })
    setEditOpen(true)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!provider) return
    setSavingEdit(true)
    setEditError(null)
    try {
      await updateDoc(doc(db, 'childcare_providers', provider.id), {
        provider_type: editForm.provider_type,
        years_experience: editForm.years_experience ? Number(editForm.years_experience) : null,
        max_children: editForm.max_children ? Number(editForm.max_children) : 2,
        hourly_rate: editForm.is_volunteer || !editForm.hourly_rate ? null : Number(editForm.hourly_rate),
        is_volunteer: editForm.is_volunteer,
        available_days: editForm.available_days,
        available_hours: editForm.available_hours.trim() || null,
        pure_vegetarian: editForm.pure_vegetarian,
        peanut_free: editForm.peanut_free,
        cpr_certified: editForm.cpr_certified,
        first_aid_certified: editForm.first_aid_certified,
        emergency_available: editForm.emergency_available,
        other_dietary_notes: editForm.other_dietary_notes.trim() || null,
        description: editForm.description.trim() || null,
        updated_at: new Date().toISOString(),
      })
      setEditOpen(false)
      await load()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update listing.')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleToggleActive = async () => {
    if (!provider) return
    setToggling(true)
    try {
      const nextActive = !provider.is_active
      await updateDoc(doc(db, 'childcare_providers', provider.id), {
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      setProvider({ ...provider, is_active: nextActive })
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </div>
    )
  }

  if (!provider) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-text mb-3">Provider Not Found</h1>
        <p className="text-text-muted mb-6">This childcare listing may have been removed or paused.</p>
        <Button variant="outline" onClick={() => router.push('/childcare')}>
          Back to Childcare
        </Button>
      </div>
    )
  }

  const canEdit = Boolean(user && (user.uid === provider.profile_id || myProfile?.is_admin))

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/childcare"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Childcare Network
        </Link>
        <SaveShareButtons
          id={provider.id}
          type="childcare"
          title={provider.profiles.display_name}
          subtitle={formatProviderTypeLabel(provider.provider_type)}
          href={`/childcare/${provider.id}`}
        />
      </div>

      <div className="bg-secondary-50 border border-secondary-100 rounded-xl p-4 flex items-start gap-3 text-sm text-secondary">
        <Lock className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <p>
          <strong>Privacy Protection:</strong> Children&apos;s names, ages, and exact home addresses are never stored or displayed. Contact details are only revealed after both parties accept a Two-Way Handshake.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-teal flex items-center justify-center text-white font-heading font-bold text-2xl flex-shrink-0">
              {provider.profiles.display_name[0]?.toUpperCase() || 'C'}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-heading text-2xl sm:text-3xl font-bold text-text">
                  {provider.profiles.display_name}
                </h1>
                <StatusDot status={provider.profiles.availability} />
                {!provider.is_active && <Badge variant="red">Paused</Badge>}
              </div>
              <p className="text-text-muted font-medium mt-0.5">
                {formatProviderTypeLabel(provider.provider_type)}
                {provider.years_experience !== null ? ` · ${provider.years_experience} yrs experience` : ''}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {provider.vsc_verified ? (
                  <VscBadge />
                ) : (
                  <Badge variant="gray" icon={<ShieldCheck className="w-3 h-3" />}>
                    VSC Not Verified
                  </Badge>
                )}
                {provider.pure_vegetarian && <Badge variant="green">Pure Vegetarian</Badge>}
                {provider.peanut_free && <Badge variant="teal">Peanut-Free Home</Badge>}
                {(provider.cpr_certified || provider.first_aid_certified) && (
                  <Badge variant="gray" icon={<Heart className="w-3 h-3" />}>
                    {[provider.cpr_certified ? 'CPR' : null, provider.first_aid_certified ? 'First Aid' : null]
                      .filter(Boolean)
                      .join(' & ')}
                  </Badge>
                )}
                {provider.emergency_available && (
                  <Badge variant="orange" icon={<Clock className="w-3 h-3" />}>
                    Emergency Drop-in
                  </Badge>
                )}
              </div>

              {provider.total_reviews > 0 && (
                <StarRating
                  rating={provider.avg_rating}
                  reviewCount={provider.total_reviews}
                  size="md"
                  className="mt-3"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            <HandshakeButton
              responderId={provider.profile_id}
              responderName={provider.profiles.display_name}
              contextType="childcare"
              contextId={provider.id}
              contextLabel={`Childcare: ${provider.profiles.display_name}`}
            />
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="w-3.5 h-3.5" />}
                  onClick={openEdit}
                >
                  Edit Listing
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={toggling}
                  leftIcon={<Power className="w-3.5 h-3.5" />}
                  onClick={() => void handleToggleActive()}
                >
                  {provider.is_active ? 'Pause' : 'Activate'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {provider.description && (
          <div className="mt-6 pt-6 border-t border-white/[0.08]">
            <h2 className="font-heading font-bold text-lg text-text mb-2">About</h2>
            <p className="text-text-muted leading-relaxed whitespace-pre-line">{provider.description}</p>
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-white/[0.08] grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <MapPin className="w-3.5 h-3.5 text-secondary" /> Approximate Area
            </div>
            <p className="text-sm font-semibold text-text">
              {provider.profiles.location_label || provider.profiles.halton_town || 'Halton Region'}
            </p>
          </div>
          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <Globe className="w-3.5 h-3.5 text-secondary" /> Languages
            </div>
            <p className="text-sm font-semibold text-text">
              {provider.languages_spoken.join(', ') || 'English'}
            </p>
          </div>
          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <Users className="w-3.5 h-3.5 text-secondary" /> Capacity
            </div>
            <p className="text-sm font-semibold text-text">Up to {provider.max_children} children</p>
          </div>
          <div className="bg-bg rounded-lg p-4">
            <div className="text-xs font-semibold text-text-muted uppercase mb-1">Rate</div>
            <p className="text-sm font-semibold text-text">
              {provider.is_volunteer
                ? 'Volunteer / Co-op'
                : provider.hourly_rate
                  ? `$${provider.hourly_rate}/hr`
                  : 'Contact for rates'}
            </p>
          </div>
        </div>

        {(provider.available_days.length > 0 ||
          provider.available_hours ||
          provider.age_groups_served.length > 0 ||
          provider.other_dietary_notes) && (
          <div className="mt-6 pt-6 border-t border-white/[0.08] grid sm:grid-cols-2 gap-4 text-sm">
            {provider.age_groups_served.length > 0 && (
              <div>
                <span className="font-semibold text-text">Age Groups: </span>
                <span className="text-text-muted">{provider.age_groups_served.join(', ')}</span>
              </div>
            )}
            {(provider.available_days.length > 0 || provider.available_hours) && (
              <div>
                <span className="font-semibold text-text">Schedule: </span>
                <span className="text-text-muted">
                  {[provider.available_days.join(', '), provider.available_hours]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            )}
            {provider.other_dietary_notes && (
              <div className="sm:col-span-2">
                <span className="font-semibold text-text">Household Notes: </span>
                <span className="text-text-muted">{provider.other_dietary_notes}</span>
              </div>
            )}
          </div>
        )}
      </Card>

      <ReviewSection
        entityCollection="childcare_providers"
        reviewsCollection="childcare_reviews"
        entityIdField="provider_id"
        entityId={provider.id}
        onRatingUpdated={(avg, count) =>
          setProvider((prev) => (prev ? { ...prev, avg_rating: avg, total_reviews: count } : prev))
        }
      />

      {editOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Childcare Listing"
        >
          <div className="bg-surface rounded-xl shadow-elevated max-w-xl w-full max-h-[90dvh] overflow-y-auto">
            <div className="bg-gradient-teal px-5 py-4 text-white flex items-center justify-between sticky top-0">
              <h3 className="font-heading font-bold text-lg text-white">Edit Childcare Listing</h3>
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
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ec-type" className="block text-sm font-semibold text-text mb-1">
                    Type
                  </label>
                  <select
                    id="ec-type"
                    name="provider_type"
                    className="input"
                    value={editForm.provider_type}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, provider_type: e.target.value as ChildcareType }))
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
                  <label htmlFor="ec-exp" className="block text-sm font-semibold text-text mb-1">
                    Experience (yrs)
                  </label>
                  <input
                    id="ec-exp"
                    name="years_experience"
                    type="number"
                    min="0"
                    className="input"
                    value={editForm.years_experience}
                    onChange={(e) => setEditForm((p) => ({ ...p, years_experience: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="ec-max" className="block text-sm font-semibold text-text mb-1">
                    Max Children
                  </label>
                  <input
                    id="ec-max"
                    name="max_children"
                    type="number"
                    min="1"
                    className="input"
                    value={editForm.max_children}
                    onChange={(e) => setEditForm((p) => ({ ...p, max_children: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label htmlFor="ec-rate" className="block text-sm font-semibold text-text mb-1">
                    Hourly Rate ($)
                  </label>
                  <input
                    id="ec-rate"
                    name="hourly_rate"
                    type="number"
                    min="0"
                    step="0.5"
                    disabled={editForm.is_volunteer}
                    className="input"
                    value={editForm.hourly_rate}
                    onChange={(e) => setEditForm((p) => ({ ...p, hourly_rate: e.target.value }))}
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-sm pb-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.is_volunteer}
                    onChange={(e) => setEditForm((p) => ({ ...p, is_volunteer: e.target.checked }))}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  Volunteer / Co-op
                </label>
              </div>
              <div>
                <span className="block text-sm font-semibold text-text mb-1.5">Available Days</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS.map((day) => {
                    const active = editForm.available_days.includes(day)
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setEditForm((p) => ({
                            ...p,
                            available_days: active
                              ? p.available_days.filter((d) => d !== day)
                              : [...p.available_days, day],
                          }))
                        }
                        className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-secondary text-white border-secondary'
                            : 'bg-surface text-text-muted border-white/[0.12]'
                        }`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div>
                <label htmlFor="ec-hours" className="block text-sm font-semibold text-text mb-1">
                  Typical Hours
                </label>
                <input
                  id="ec-hours"
                  name="available_hours"
                  type="text"
                  className="input"
                  value={editForm.available_hours}
                  onChange={(e) => setEditForm((p) => ({ ...p, available_hours: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="ec-desc" className="block text-sm font-semibold text-text mb-1">
                  Description
                </label>
                <textarea
                  id="ec-desc"
                  name="description"
                  rows={3}
                  className="input"
                  value={editForm.description}
                  onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="ec-diet" className="block text-sm font-semibold text-text mb-1">
                  Household / Dietary Notes
                </label>
                <input
                  id="ec-diet"
                  name="other_dietary_notes"
                  type="text"
                  className="input"
                  value={editForm.other_dietary_notes}
                  onChange={(e) => setEditForm((p) => ({ ...p, other_dietary_notes: e.target.value }))}
                />
              </div>
              <div className="flex flex-wrap gap-4">
                {[
                  ['pure_vegetarian', 'Pure Veg'],
                  ['peanut_free', 'Peanut-Free'],
                  ['cpr_certified', 'CPR'],
                  ['first_aid_certified', 'First Aid'],
                  ['emergency_available', 'Emergency Drop-in'],
                ].map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editForm[key as keyof typeof editForm])}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, [key]: e.target.checked }))
                      }
                      className="w-4 h-4 accent-primary rounded"
                    />
                    {label}
                  </label>
                ))}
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
