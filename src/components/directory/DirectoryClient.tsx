'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { Search, SlidersHorizontal, Star, Zap, Users, Globe, Plus } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { offlineDB } from '@/lib/db/offline'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { Badge, Card, Skeleton, StarRating, StatusDot, VouchedBadge } from '@/components/ui/index'
import {
  HALTON_TOWNS,
  TRADE_CATEGORIES,
  formatCategoryLabel,
  normalizeProfile,
  normalizeTradesperson,
  type ProTip,
  type TradespersonWithProfile,
} from '@/lib/types/domain'

export default function DirectoryClient() {
  const searchParams = useSearchParams()
  const { locale, t } = useLanguage() as unknown as {
    locale: string
    t?: (k: string) => string
  }

  const [allItems, setAllItems] = useState<TradespersonWithProfile[]>([])
  const [proTips, setProTips] = useState<ProTip[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '')
  const [category, setCategory] = useState(searchParams.get('category') ?? '')
  const [town, setTown] = useState(searchParams.get('town') ?? '')
  const [teluguOnly, setTeluguOnly] = useState(searchParams.get('telugu') === 'true')
  const [emergencyOnly, setEmergencyOnly] = useState(
    searchParams.get('emergency') === 'true' || searchParams.get('filter') === 'emergency'
  )
  const [vouchedOnly, setVouchedOnly] = useState(searchParams.get('vouched') === 'true')
  const [sortBy, setSortBy] = useState<'rating' | 'reviews' | 'newest'>('rating')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const snap = await getDocs(
        query(collection(db, 'tradespeople'), where('is_active', '==', true))
      )
      const baseList = snap.docs.map((d) => normalizeTradesperson(d.id, d.data()))

      const uniqueProfileIds = Array.from(
        new Set(baseList.map((item) => item.profile_id).filter(Boolean))
      )
      const profileMap = new Map<string, ReturnType<typeof normalizeProfile>>()
      await Promise.all(
        uniqueProfileIds.map(async (uid) => {
          try {
            const pDoc = await getDoc(doc(db, 'profiles', uid))
            if (pDoc.exists()) {
              profileMap.set(uid, normalizeProfile(pDoc.id, pDoc.data()))
            }
          } catch {
            // fallback below
          }
        })
      )

      const enriched: TradespersonWithProfile[] = baseList.map((item) => {
        const p = profileMap.get(item.profile_id)
        return {
          ...item,
          profiles: {
            id: p?.id ?? item.profile_id,
            display_name: p?.display_name ?? 'Community Tradesperson',
            location_label: p?.location_label ?? null,
            halton_town: p?.halton_town ?? null,
            avatar_url: p?.avatar_url ?? null,
            availability: p?.availability ?? 'offline',
            emergency_note: p?.emergency_note ?? null,
            tier: p?.tier,
          },
        }
      })

      setAllItems(enriched)

      // Cache for offline viewing
      const now = Date.now()
      void offlineDB.tradespeople
        .bulkPut(
          enriched.map((item) => ({
            id: item.id,
            profile_id: item.profile_id,
            business_name: item.business_name,
            category: item.category,
            speaks_telugu: item.speaks_telugu,
            emergency_24_7: item.emergency_24_7,
            community_vouched: item.community_vouched,
            description: item.description,
            service_area: item.service_area,
            avg_rating: item.avg_rating,
            total_reviews: item.total_reviews,
            is_active: item.is_active,
            display_name: item.profiles.display_name,
            location_label: item.profiles.location_label,
            halton_town: item.profiles.halton_town,
            avatar_url: item.profiles.avatar_url,
            cached_at: now,
          }))
        )
        .catch(() => {})

      // Load pro tips (single-field query, sorted client-side to avoid composite index)
      const tipsSnap = await getDocs(
        query(collection(db, 'pro_tips'), where('is_active', '==', true))
      ).catch(() => null)
      if (tipsSnap) {
        const tips: ProTip[] = tipsSnap.docs
          .map((d) => {
            const data = d.data()
            return {
              id: d.id,
              category: data.category,
              title_en: String(data.title_en ?? ''),
              title_te: typeof data.title_te === 'string' ? data.title_te : null,
              body_en: String(data.body_en ?? ''),
              body_te: typeof data.body_te === 'string' ? data.body_te : null,
              tip_type: data.tip_type ?? 'general',
              gta_avg_rate: typeof data.gta_avg_rate === 'number' ? data.gta_avg_rate : null,
              sort_order: typeof data.sort_order === 'number' ? data.sort_order : 0,
              is_active: data.is_active !== false,
            } as ProTip
          })
          .sort((a, b) => a.sort_order - b.sort_order)
        setProTips(tips)
      }
    } catch (err) {
      console.error('Failed to load directory:', err)
      // Fallback to offline cache if available
      const cached = await offlineDB.tradespeople.toArray().catch(() => [])
      if (cached.length > 0) {
        setAllItems(
          cached.map((c) => ({
            ...c,
            category: c.category as TradespersonWithProfile['category'],
            years_experience: null,
            license_number: null,
            insurance_verified: false,
            diagnostic_fee: null,
            hourly_rate: null,
            profiles: {
              id: c.profile_id,
              display_name: c.display_name,
              location_label: c.location_label,
              halton_town: c.halton_town,
              avatar_url: c.avatar_url,
              availability: 'offline',
            },
          }))
        )
      } else {
        setError('Error loading directory. Please check your connection and try again.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData()
    }, 0)
    return () => clearTimeout(t)
  }, [loadData])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = allItems.filter((item) => {
      if (category && item.category !== category) return false
      if (teluguOnly && !item.speaks_telugu) return false
      if (emergencyOnly && !item.emergency_24_7) return false
      if (vouchedOnly && !item.community_vouched) return false
      if (town) {
        const matchesHome = item.profiles.halton_town === town
        const matchesArea = item.service_area.includes(town)
        if (!matchesHome && !matchesArea) return false
      }
      if (q) {
        const haystack = [
          item.business_name,
          item.profiles.display_name,
          item.description,
          formatCategoryLabel(item.category),
          item.profiles.halton_town,
          item.profiles.location_label,
          ...item.service_area,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'reviews') return b.total_reviews - a.total_reviews
      if (sortBy === 'newest') return (b.created_at ?? '').localeCompare(a.created_at ?? '')
      if (b.avg_rating !== a.avg_rating) return b.avg_rating - a.avg_rating
      return b.total_reviews - a.total_reviews
    })
  }, [allItems, category, emergencyOnly, searchQuery, sortBy, teluguOnly, town, vouchedOnly])

  const categoryTips = useMemo(() => {
    if (!category) return []
    return proTips.filter((tip) => tip.category === category).slice(0, 3)
  }, [category, proTips])

  const clearFilters = () => {
    setSearchQuery('')
    setCategory('')
    setTown('')
    setTeluguOnly(false)
    setEmergencyOnly(false)
    setVouchedOnly(false)
    setSortBy('rating')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="section-title flex items-center gap-3">
            <Users className="w-7 h-7 text-secondary" aria-hidden="true" />
            {locale === 'te' ? 'వ్యాపారుల నిర్దేశిక' : 'Tradesperson Directory'}
          </h1>
          <p className="section-subtitle">
            {t ? t('directory.subtitle') : 'Find trusted Telugu-speaking professionals in Halton Region & GTA'}
          </p>
        </div>
        <Link
          href="/directory/new"
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {locale === 'te' ? 'సేవను చేర్చండి' : 'List Service'}
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-gray-100 shadow-card p-5 mb-8">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-secondary" aria-hidden="true" />
            <span className="font-semibold text-text text-sm">Filter &amp; Search</span>
          </div>
          {(searchQuery || category || town || teluguOnly || emergencyOnly || vouchedOnly) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-secondary hover:underline cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, trade, town..."
              className="input pl-9"
              aria-label="Search tradespeople"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input"
            aria-label="Filter by trade category"
          >
            <option value="">All Trades</option>
            {TRADE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={town}
            onChange={(e) => setTown(e.target.value)}
            className="input"
            aria-label="Filter by Halton town"
          >
            <option value="">All Halton &amp; GTA</option>
            {HALTON_TOWNS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'reviews' | 'newest')}
            className="input"
            aria-label="Sort tradespeople"
          >
            <option value="rating">Highest Rated</option>
            <option value="reviews">Most Reviewed</option>
            <option value="newest">Newest Listed</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-5 items-center mt-4 pt-4 border-t border-gray-100">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={teluguOnly}
              onChange={(e) => setTeluguOnly(e.target.checked)}
              className="w-4 h-4 accent-secondary rounded"
            />
            <Globe className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            <span className="text-sm font-medium text-text">Speaks Telugu</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={emergencyOnly}
              onChange={(e) => setEmergencyOnly(e.target.checked)}
              className="w-4 h-4 accent-danger rounded"
            />
            <Zap className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
            <span className="text-sm font-medium text-text">Emergency 24/7</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={vouchedOnly}
              onChange={(e) => setVouchedOnly(e.target.checked)}
              className="w-4 h-4 accent-success rounded"
            />
            <Star className="w-3.5 h-3.5 text-success" aria-hidden="true" />
            <span className="text-sm font-medium text-text">Community Vouched</span>
          </label>
        </div>
      </div>

      {/* Pro-Tips */}
      {categoryTips.length > 0 && (
        <section className="mb-8" aria-labelledby="pro-tips-heading">
          <h2 id="pro-tips-heading" className="text-base font-bold text-secondary mb-3 flex items-center gap-2">
            <span aria-hidden="true">💡</span>
            GTA Pro-Tips for {formatCategoryLabel(category)}
          </h2>
          <div className="space-y-2">
            {categoryTips.map((tip) => (
              <ProTipCard key={tip.id} tip={tip} locale={locale} />
            ))}
          </div>
        </section>
      )}

      {/* Results */}
      {loading ? (
        <DirectorySkeletons />
      ) : error ? (
        <div role="alert" className="text-center py-16 text-danger">
          {error}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-gray-400" aria-hidden="true" />
          </div>
          <h2 className="font-heading font-bold text-xl text-text mb-2">No Results Found</h2>
          <p className="text-text-muted mb-6">
            Try adjusting your filters or broadening your search area.
          </p>
          <button type="button" onClick={clearFilters} className="btn-outline">
            Clear Filters
          </button>
        </div>
      ) : (
        <div>
          <p className="text-sm text-text-muted mb-4">
            {filteredItems.length} result{filteredItems.length !== 1 ? 's' : ''} found
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list" aria-label="Tradesperson listings">
            {filteredItems.map((item) => (
              <TradespersonCard key={item.id} tradesperson={item} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TradespersonCard({ tradesperson: t }: { tradesperson: TradespersonWithProfile }) {
  const profile = t.profiles
  const categoryLabel = formatCategoryLabel(t.category)
  const displayTitle = t.business_name || profile.display_name

  return (
    <article role="listitem">
      <Link href={`/directory/${t.id}`} className="block group h-full">
        <Card hover className="p-5 h-full flex flex-col">
          <div className="flex items-start gap-3 mb-3">
            <div
              className="w-12 h-12 rounded-xl bg-gradient-teal flex items-center justify-center flex-shrink-0 text-white font-heading font-bold text-lg"
              aria-hidden="true"
            >
              {displayTitle[0]?.toUpperCase() || 'T'}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading font-bold text-text group-hover:text-secondary transition-colors truncate">
                  {displayTitle}
                </h3>
                <StatusDot status={profile.availability} />
              </div>
              <div className="text-sm text-text-muted">{categoryLabel}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {t.speaks_telugu && (
              <Badge variant="teal" icon={<Globe className="w-3 h-3" />}>
                Speaks Telugu
              </Badge>
            )}
            {t.emergency_24_7 && (
              <Badge variant="orange" icon={<Zap className="w-3 h-3" />}>
                Emergency 24/7
              </Badge>
            )}
            {t.community_vouched && <VouchedBadge />}
          </div>

          {t.total_reviews > 0 && (
            <StarRating
              rating={t.avg_rating}
              reviewCount={t.total_reviews}
              size="sm"
              className="mb-3"
            />
          )}

          {t.description && (
            <p className="text-sm text-text-muted line-clamp-2 mb-3">{t.description}</p>
          )}

          <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-100 text-xs text-text-muted">
            <span className="truncate">
              {profile.location_label ||
                profile.halton_town ||
                t.service_area[0] ||
                'Halton Region'}
            </span>
            {(t.diagnostic_fee || t.hourly_rate) && (
              <span className="font-medium text-text ml-2 whitespace-nowrap">
                {t.diagnostic_fee
                  ? `From $${t.diagnostic_fee}`
                  : `$${t.hourly_rate}/hr`}
              </span>
            )}
          </div>
        </Card>
      </Link>
    </article>
  )
}

export function ProTipCard({ tip, locale }: { tip: ProTip; locale: string }) {
  const tipTypeLabel: Record<string, string> = {
    market_rate: '💰 Market Rate',
    interview_question: '❓ Ask This',
    bargaining_strategy: '🤝 Bargaining Tip',
    compliance: '⚠️ Compliance',
    general: '💡 Pro Tip',
  }
  const title = locale === 'te' && tip.title_te ? tip.title_te : tip.title_en
  const body = locale === 'te' && tip.body_te ? tip.body_te : tip.body_en

  return (
    <details className="group bg-primary/5 border border-primary/20 rounded-lg overflow-hidden">
      <summary className="flex items-center justify-between px-4 py-3 cursor-pointer list-none select-none hover:bg-primary/10 transition-colors">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-primary-dark bg-primary/15 px-2 py-0.5 rounded-full">
            {tipTypeLabel[tip.tip_type] ?? '💡 Pro Tip'}
          </span>
          <span className="font-semibold text-text text-sm">{title}</span>
          {tip.gta_avg_rate && (
            <span className="text-xs text-text-muted ml-1">~${tip.gta_avg_rate}</span>
          )}
        </div>
        <span className="text-text-muted text-xs group-open:rotate-180 transition-transform" aria-hidden="true">
          ▼
        </span>
      </summary>
      <div className="px-4 pb-4 pt-2 text-sm text-text-muted whitespace-pre-line leading-relaxed border-t border-primary/10">
        {body}
      </div>
    </details>
  )
}

function DirectorySkeletons() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading...">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-surface rounded-card border border-gray-100 p-5 shadow-card">
          <div className="flex gap-3 mb-3">
            <Skeleton className="w-12 h-12 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton lines={3} className="mb-3" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </div>
  )
}
