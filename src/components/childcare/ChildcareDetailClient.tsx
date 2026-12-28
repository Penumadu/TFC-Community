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
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating, StatusDot, VscBadge } from '@/components/ui/index'
import HandshakeButton from '@/components/shared/HandshakeButton'
import ReviewSection from '@/components/shared/ReviewSection'
import {
  formatProviderTypeLabel,
  normalizeChildcareProvider,
  normalizeProfile,
  type ChildcareProviderWithProfile,
} from '@/lib/types/domain'

export default function ChildcareDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const { user } = useAuth()
  const [provider, setProvider] = useState<ChildcareProviderWithProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)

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

  const isOwner = Boolean(user && user.uid === provider.profile_id)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      <Link
        href="/childcare"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Childcare Network
      </Link>

      {/* Privacy Notice */}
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
            {isOwner && (
              <Button
                variant="outline"
                size="sm"
                loading={toggling}
                leftIcon={<Power className="w-3.5 h-3.5" />}
                onClick={() => void handleToggleActive()}
              >
                {provider.is_active ? 'Pause Listing' : 'Activate Listing'}
              </Button>
            )}
          </div>
        </div>

        {provider.description && (
          <div className="mt-6 pt-6 border-t border-gray-100">
            <h2 className="font-heading font-bold text-lg text-text mb-2">About</h2>
            <p className="text-text-muted leading-relaxed whitespace-pre-line">{provider.description}</p>
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-gray-100 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          <div className="mt-6 pt-6 border-t border-gray-100 grid sm:grid-cols-2 gap-4 text-sm">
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
    </div>
  )
}
