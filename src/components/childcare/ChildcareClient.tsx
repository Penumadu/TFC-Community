'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { Search, SlidersHorizontal, ShieldCheck, Heart, Baby, Clock, Plus } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { useT } from '@/lib/i18n/LanguageContext'
import { Badge, Card, Skeleton, StarRating, StatusDot, VscBadge } from '@/components/ui/index'
import {
  PROVIDER_TYPES,
  formatProviderTypeLabel,
  normalizeChildcareProvider,
  normalizeProfile,
  type ChildcareProviderWithProfile,
} from '@/lib/types/domain'

export default function ChildcareClient() {
  const searchParams = useSearchParams()
  const { profile: myProfile } = useAuth()
  const { t } = useT()

  const [allProviders, setAllProviders] = useState<ChildcareProviderWithProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '')
  const [providerType, setProviderType] = useState(searchParams.get('type') ?? '')
  const [vscOnly, setVscOnly] = useState(searchParams.get('vsc') === 'true')
  const [vegOnly, setVegOnly] = useState(searchParams.get('veg') === 'true')
  const [peanutFreeOnly, setPeanutFreeOnly] = useState(searchParams.get('peanut') === 'true')
  const [cprOnly, setCprOnly] = useState(searchParams.get('cpr') === 'true')
  const [emergencyOnly, setEmergencyOnly] = useState(searchParams.get('emergency') === 'true')
  const [sortBy, setSortBy] = useState<'vsc_rating' | 'rating' | 'rate_low'>('vsc_rating')

  const loadProviders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const snap = await getDocs(
        query(collection(db, 'childcare_providers'), where('is_active', '==', true))
      )
      const baseList = snap.docs.map((d) => normalizeChildcareProvider(d.id, d.data()))

      const uniqueIds = Array.from(new Set(baseList.map((p) => p.profile_id).filter(Boolean)))
      const profileMap = new Map<string, ReturnType<typeof normalizeProfile>>()
      await Promise.all(
        uniqueIds.map(async (uid) => {
          try {
            const pDoc = await getDoc(doc(db, 'profiles', uid))
            if (pDoc.exists()) profileMap.set(uid, normalizeProfile(pDoc.id, pDoc.data()))
          } catch {
            // fallback below
          }
        })
      )

      const enriched: ChildcareProviderWithProfile[] = baseList.map((p) => {
        const prof = profileMap.get(p.profile_id)
        return {
          ...p,
          profiles: {
            id: prof?.id ?? p.profile_id,
            display_name: prof?.display_name ?? 'Community Provider',
            location_label: prof?.location_label ?? null,
            halton_town: prof?.halton_town ?? null,
            avatar_url: prof?.avatar_url ?? null,
            availability: prof?.availability ?? 'offline',
            vsc_status: prof?.vsc_status ?? null,
            tier: prof?.tier,
          },
        }
      })

      setAllProviders(enriched)
    } catch (err) {
      console.error('Failed to load childcare providers:', err)
      setError('Error loading childcare providers. Please refresh and try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProviders()
    }, 0)
    return () => clearTimeout(t)
  }, [loadProviders])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = allProviders.filter((p) => {
      if (providerType && p.provider_type !== providerType) return false
      if (vscOnly && !p.vsc_verified) return false
      if (vegOnly && !p.pure_vegetarian) return false
      if (peanutFreeOnly && !p.peanut_free) return false
      if (cprOnly && !p.cpr_certified && !p.first_aid_certified) return false
      if (emergencyOnly && !p.emergency_available) return false
      if (q) {
        const hay = [
          p.profiles.display_name,
          formatProviderTypeLabel(p.provider_type),
          p.description,
          p.profiles.halton_town,
          p.profiles.location_label,
          ...p.languages_spoken,
          ...p.age_groups_served,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'rate_low') {
        const ra = a.is_volunteer ? 0 : (a.hourly_rate ?? 9999)
        const rb = b.is_volunteer ? 0 : (b.hourly_rate ?? 9999)
        return ra - rb
      }
      if (sortBy === 'vsc_rating' && a.vsc_verified !== b.vsc_verified) {
        return b.vsc_verified ? 1 : -1
      }
      if (b.avg_rating !== a.avg_rating) return b.avg_rating - a.avg_rating
      return b.total_reviews - a.total_reviews
    })
  }, [allProviders, cprOnly, emergencyOnly, peanutFreeOnly, providerType, searchQuery, sortBy, vegOnly, vscOnly])

  const clearFilters = () => {
    setSearchQuery('')
    setProviderType('')
    setVscOnly(false)
    setVegOnly(false)
    setPeanutFreeOnly(false)
    setCprOnly(false)
    setEmergencyOnly(false)
    setSortBy('vsc_rating')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="section-title flex items-center gap-3">
            <Baby className="w-7 h-7 text-secondary" aria-hidden="true" />
            {t('childcare.title')}
          </h1>
          <p className="section-subtitle">
            {t('childcare.subtitle')}
          </p>
        </div>
        <Link href="/childcare/new" className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('childcare.list_provider')}
        </Link>
      </div>

      {/* Safety Banner */}
      <div className="bg-success-light border border-success/20 rounded-xl p-4 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-success flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-success-dark">VSC Verification (Tier 3)</h3>
            <p className="text-sm text-text-muted mt-1">
              Providers with the <strong className="text-text">VSC Verified</strong> badge have had their Vulnerable Sector Check verified by portal admins.
            </p>
          </div>
        </div>
        {myProfile?.vsc_status !== 'approved' && (
          <Link href="/profile#vsc" className="btn-secondary text-sm whitespace-nowrap self-start sm:self-center">
            {myProfile?.vsc_status === 'pending' ? 'VSC Under Review' : 'Submit My VSC'}
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-white/[0.08] shadow-card p-5 mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-secondary" aria-hidden="true" />
            <span className="font-semibold text-text text-sm">Filter Providers</span>
          </div>
          {(searchQuery || providerType || vscOnly || vegOnly || peanutFreeOnly || cprOnly || emergencyOnly) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-secondary hover:underline cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <input
              id="cc-search"
              name="q"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, language, town..."
              className="input pl-9"
              aria-label="Search providers"
            />
          </div>

          <select
            id="cc-type"
            name="type"
            value={providerType}
            onChange={(e) => setProviderType(e.target.value)}
            className="input"
            aria-label="Filter by provider type"
          >
            <option value="">All Provider Types</option>
            {PROVIDER_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            id="cc-sort"
            name="sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'vsc_rating' | 'rating' | 'rate_low')}
            className="input"
            aria-label="Sort providers"
          >
            <option value="vsc_rating">VSC Verified &amp; Highest Rated</option>
            <option value="rating">Highest Rated</option>
            <option value="rate_low">Lowest Rate / Volunteer First</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-5 items-center mt-4 pt-4 border-t border-white/[0.08]">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={vscOnly} onChange={(e) => setVscOnly(e.target.checked)} className="w-4 h-4 accent-success rounded" />
            <ShieldCheck className="w-3.5 h-3.5 text-success" aria-hidden="true" />
            <span className="text-sm font-medium text-text">VSC Verified</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="w-4 h-4 accent-secondary rounded" />
            <span className="text-sm font-medium text-text">Pure Veg</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={peanutFreeOnly} onChange={(e) => setPeanutFreeOnly(e.target.checked)} className="w-4 h-4 accent-warning rounded" />
            <span className="text-sm font-medium text-text">Peanut-Free</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={cprOnly} onChange={(e) => setCprOnly(e.target.checked)} className="w-4 h-4 accent-primary rounded" />
            <Heart className="w-3.5 h-3.5 text-primary-dark" aria-hidden="true" />
            <span className="text-sm font-medium text-text">CPR/First Aid</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={emergencyOnly} onChange={(e) => setEmergencyOnly(e.target.checked)} className="w-4 h-4 accent-danger rounded" />
            <Clock className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
            <span className="text-sm font-medium text-text">Emergency Drop-in</span>
          </label>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <ProviderSkeletons />
      ) : error ? (
        <div role="alert" className="text-center py-16 text-danger">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full bg-white/[0.06] flex items-center justify-center mx-auto mb-4">
            <Baby className="w-8 h-8 text-gray-400" aria-hidden="true" />
          </div>
          <h2 className="font-heading font-bold text-xl text-text mb-2">No Providers Found</h2>
          <p className="text-text-muted mb-6">Try adjusting your filters to find childcare providers in your area.</p>
          <button type="button" onClick={clearFilters} className="btn-outline">
            Clear Filters
          </button>
        </div>
      ) : (
        <div>
          <p className="text-sm text-text-muted mb-4">
            {filtered.length} provider{filtered.length !== 1 ? 's' : ''} found
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list" aria-label="Childcare providers">
            {filtered.map((p) => (
              <ProviderCard key={p.id} provider={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ProviderCard({ provider: p }: { provider: ChildcareProviderWithProfile }) {
  const profile = p.profiles
  const typeLabel = formatProviderTypeLabel(p.provider_type)

  return (
    <article role="listitem">
      <Link href={`/childcare/${p.id}`} className="block group h-full">
        <Card hover className="p-5 h-full flex flex-col border-t-4 border-t-transparent hover:border-t-secondary transition-all">
          <div className="flex items-start gap-4 mb-4">
            <div
              className="w-14 h-14 rounded-full p-[2.5px] ring-gradient-emerald flex-shrink-0 shadow-sm"
              aria-hidden="true"
            >
              <div className="w-full h-full rounded-full bg-[#121321] flex items-center justify-center text-white font-heading font-bold text-xl">
                {profile.display_name[0]?.toUpperCase() || 'C'}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading font-bold text-text group-hover:text-secondary transition-colors truncate">
                  {profile.display_name}
                </h3>
                <StatusDot status={profile.availability} />
              </div>
              <p className="text-sm text-text-muted font-medium">{typeLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {p.vsc_verified && <VscBadge />}
            {p.pure_vegetarian && <Badge variant="green">Pure Veg</Badge>}
            {p.peanut_free && <Badge variant="teal">Peanut-Free</Badge>}
            {(p.cpr_certified || p.first_aid_certified) && (
              <Badge variant="gray" icon={<Heart className="w-3 h-3" />}>CPR/First Aid</Badge>
            )}
            {p.emergency_available && (
              <Badge variant="orange" icon={<Clock className="w-3 h-3" />}>Emergency Drop-in</Badge>
            )}
          </div>

          {p.total_reviews > 0 && (
            <StarRating rating={p.avg_rating} reviewCount={p.total_reviews} size="sm" className="mb-3" />
          )}

          {p.description && (
            <p className="text-sm text-text-muted line-clamp-2 mb-4">{p.description}</p>
          )}

          <div className="flex items-center justify-between mt-auto pt-4 border-t border-white/[0.08] text-sm">
            <span className="text-text-muted truncate max-w-[55%]">
              {profile.location_label || profile.halton_town || 'Halton Region'}
            </span>
            <span className="font-medium text-text bg-surface-muted px-2.5 py-1 rounded-md whitespace-nowrap">
              {p.is_volunteer
                ? 'Volunteer / Co-op'
                : p.hourly_rate
                  ? `$${p.hourly_rate}/hr`
                  : 'Contact for rates'}
            </span>
          </div>
        </Card>
      </Link>
    </article>
  )
}

function ProviderSkeletons() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading...">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-surface rounded-card border border-white/[0.08] p-5 shadow-card">
          <div className="flex gap-4 mb-4">
            <Skeleton className="w-14 h-14 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-2 py-1">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
          <Skeleton lines={2} className="mb-4" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      ))}
    </div>
  )
}
