'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import {
  ArrowLeft,
  Globe,
  Zap,
  ShieldCheck,
  MapPin,
  Clock,
  DollarSign,
  Award,
  Power,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating, StatusDot, VouchedBadge } from '@/components/ui/index'
import HandshakeButton from '@/components/shared/HandshakeButton'
import ReviewSection from '@/components/shared/ReviewSection'
import { ProTipCard } from '@/components/directory/DirectoryClient'
import {
  formatCategoryLabel,
  normalizeProfile,
  normalizeTradesperson,
  type ProTip,
  type TradespersonWithProfile,
} from '@/lib/types/domain'

export default function TradespersonDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const { user } = useAuth()
  const { locale } = useLanguage()

  const [item, setItem] = useState<TradespersonWithProfile | null>(null)
  const [proTips, setProTips] = useState<ProTip[]>([])
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await getDoc(doc(db, 'tradespeople', id))
      if (!snap.exists()) {
        setItem(null)
        return
      }
      const base = normalizeTradesperson(snap.id, snap.data())
      let p = null
      if (base.profile_id) {
        const pSnap = await getDoc(doc(db, 'profiles', base.profile_id)).catch(() => null)
        if (pSnap?.exists()) p = normalizeProfile(pSnap.id, pSnap.data())
      }
      setItem({
        ...base,
        profiles: {
          id: p?.id ?? base.profile_id,
          display_name: p?.display_name ?? 'Community Tradesperson',
          location_label: p?.location_label ?? null,
          halton_town: p?.halton_town ?? null,
          avatar_url: p?.avatar_url ?? null,
          availability: p?.availability ?? 'offline',
          emergency_note: p?.emergency_note ?? null,
          tier: p?.tier,
        },
      })

      const tipsSnap = await getDocs(
        query(collection(db, 'pro_tips'), where('is_active', '==', true))
      ).catch(() => null)
      if (tipsSnap) {
        setProTips(
          tipsSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ProTip, 'id'>) }))
            .filter((t) => t.category === base.category && t.is_active !== false)
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
            .slice(0, 3)
        )
      }
    } catch (err) {
      console.error('Failed to load tradesperson detail:', err)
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
    if (!item) return
    setToggling(true)
    try {
      const nextActive = !item.is_active
      await updateDoc(doc(db, 'tradespeople', item.id), {
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      setItem({ ...item, is_active: nextActive })
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    )
  }

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-text mb-3">Listing Not Found</h1>
        <p className="text-text-muted mb-6">This tradesperson listing may have been removed or deactivated.</p>
        <Button variant="outline" onClick={() => router.push('/directory')}>
          Back to Directory
        </Button>
      </div>
    )
  }

  const displayTitle = item.business_name || item.profiles.display_name
  const isOwner = Boolean(user && user.uid === item.profile_id)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      <Link
        href="/directory"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Tradesperson Directory
      </Link>

      {/* Main Profile Card */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-teal flex items-center justify-center text-white font-heading font-bold text-2xl flex-shrink-0">
              {displayTitle[0]?.toUpperCase() || 'T'}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-heading text-2xl sm:text-3xl font-bold text-text">
                  {displayTitle}
                </h1>
                <StatusDot status={item.profiles.availability} />
                {!item.is_active && <Badge variant="red">Paused</Badge>}
              </div>
              <p className="text-text-muted font-medium mt-0.5">
                {formatCategoryLabel(item.category)} · Listed by {item.profiles.display_name}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {item.speaks_telugu && (
                  <Badge variant="teal" icon={<Globe className="w-3 h-3" />}>Speaks Telugu</Badge>
                )}
                {item.emergency_24_7 && (
                  <Badge variant="orange" icon={<Zap className="w-3 h-3" />}>Emergency 24/7</Badge>
                )}
                {item.community_vouched && <VouchedBadge />}
                {item.insurance_verified && (
                  <Badge variant="green" icon={<ShieldCheck className="w-3 h-3" />}>Insured</Badge>
                )}
              </div>

              {item.total_reviews > 0 && (
                <StarRating
                  rating={item.avg_rating}
                  reviewCount={item.total_reviews}
                  size="md"
                  className="mt-3"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            <HandshakeButton
              responderId={item.profile_id}
              responderName={displayTitle}
              contextType="tradesperson"
              contextId={item.id}
              contextLabel={displayTitle}
            />
            {isOwner && (
              <Button
                variant="outline"
                size="sm"
                loading={toggling}
                leftIcon={<Power className="w-3.5 h-3.5" />}
                onClick={() => void handleToggleActive()}
              >
                {item.is_active ? 'Pause Listing' : 'Activate Listing'}
              </Button>
            )}
          </div>
        </div>

        {/* Emergency note */}
        {item.profiles.emergency_note && (
          <div className="mt-5 rounded-lg bg-primary-50 border border-primary-200 px-4 py-3 text-sm text-primary-dark">
            <strong>Availability Note:</strong> {item.profiles.emergency_note}
          </div>
        )}

        {/* Description */}
        {item.description && (
          <div className="mt-6 pt-6 border-t border-gray-100">
            <h2 className="font-heading font-bold text-lg text-text mb-2">About the Service</h2>
            <p className="text-text-muted leading-relaxed whitespace-pre-line">{item.description}</p>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="mt-6 pt-6 border-t border-gray-100 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <MapPin className="w-3.5 h-3.5 text-secondary" />
              Approximate Area
            </div>
            <p className="text-sm font-semibold text-text">
              {item.profiles.location_label || item.profiles.halton_town || 'Halton Region'}
            </p>
            {item.service_area.length > 0 && (
              <p className="text-xs text-text-muted mt-1">Serves: {item.service_area.join(', ')}</p>
            )}
          </div>

          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <DollarSign className="w-3.5 h-3.5 text-secondary" />
              Rates
            </div>
            <p className="text-sm font-semibold text-text">
              {item.diagnostic_fee ? `$${item.diagnostic_fee} diagnostic` : 'Quote on request'}
            </p>
            {item.hourly_rate && (
              <p className="text-xs text-text-muted mt-1">${item.hourly_rate}/hr labour</p>
            )}
          </div>

          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <Clock className="w-3.5 h-3.5 text-secondary" />
              Experience
            </div>
            <p className="text-sm font-semibold text-text">
              {item.years_experience !== null ? `${item.years_experience}+ years` : 'Not specified'}
            </p>
          </div>

          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <Award className="w-3.5 h-3.5 text-secondary" />
              License
            </div>
            <p className="text-sm font-semibold text-text">
              {item.license_number || 'Ask provider'}
            </p>
          </div>
        </div>
      </Card>

      {/* Pro-Tips */}
      {proTips.length > 0 && (
        <section aria-labelledby="detail-tips-heading">
          <h2 id="detail-tips-heading" className="font-heading text-xl font-bold text-secondary mb-3 flex items-center gap-2">
            <span aria-hidden="true">💡</span>
            GTA Pro-Tips for Hiring a {formatCategoryLabel(item.category)}
          </h2>
          <div className="space-y-2">
            {proTips.map((tip) => (
              <ProTipCard key={tip.id} tip={tip} locale={locale} />
            ))}
          </div>
        </section>
      )}

      {/* Community Reviews */}
      <ReviewSection
        entityCollection="tradespeople"
        reviewsCollection="reviews"
        entityIdField="tradesperson_id"
        entityId={item.id}
        onRatingUpdated={(avg, count) =>
          setItem((prev) => (prev ? { ...prev, avg_rating: avg, total_reviews: count } : prev))
        }
      />
    </div>
  )
}
