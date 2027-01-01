'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { collection, deleteDoc, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import {
  Search,
  SlidersHorizontal,
  Star,
  Zap,
  Users,
  Globe,
  Plus,
  ArrowUpRight,
  Sparkles,
  HeartHandshake,
  Pencil,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { offlineDB } from '@/lib/db/offline'
import { useT } from '@/lib/i18n/LanguageContext'
import { useChat } from '@/components/chat/ChatContext'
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

const AVATAR_RINGS = [
  'ring-gradient-violet',
  'ring-gradient-emerald',
  'ring-gradient-amber',
  'ring-gradient-cyan',
]

export default function DirectoryClient() {
  const searchParams = useSearchParams()
  const { user, profile: myProfile } = useAuth()
  const { locale, t } = useT()
  const { openChat } = useChat()
  const [aiQuickInput, setAiQuickInput] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const isAdmin = myProfile?.is_admin === true

  const [allItems, setAllItems] = useState<TradespersonWithProfile[]>([])
  const [proTips, setProTips] = useState<ProTip[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(true)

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

      const now = Date.now()
      void offlineDB.tradespeople
        .bulkPut(
          enriched.map((item) => ({
            id: item.id,
            profile_id: item.profile_id,
            added_by_name: item.added_by_name ?? null,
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
    const timer = setTimeout(() => {
      void loadData()
    }, 0)
    return () => clearTimeout(timer)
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
          item.added_by_name,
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

  const analytics = useMemo(() => {
    const total = allItems.length
    const teluguCount = allItems.filter((i) => i.speaks_telugu).length
    const emergencyCount = allItems.filter((i) => i.emergency_24_7).length
    const vouchedCount = allItems.filter((i) => i.community_vouched).length
    const teluguPct = total > 0 ? Math.round((teluguCount / total) * 100) : 0
    return { total, teluguCount, emergencyCount, vouchedCount, teluguPct }
  }, [allItems])

  const categoryTips = useMemo(() => {
    if (!category) return []
    return proTips.filter((tip) => tip.category === category).slice(0, 3)
  }, [category, proTips])

  const handleAdminDelete = async (target: TradespersonWithProfile) => {
    if (!isAdmin) return
    const label = target.business_name || target.profiles.display_name
    if (!window.confirm(`Permanently delete "${label}"? This cannot be undone.`)) return
    setDeletingId(target.id)
    try {
      await deleteDoc(doc(db, 'tradespeople', target.id))
      setAllItems((prev) => prev.filter((item) => item.id !== target.id))
      void offlineDB.tradespeople.delete(target.id).catch(() => {})
    } catch (err) {
      console.error('Failed to delete tradesperson:', err)
      setError(err instanceof Error ? err.message : 'Failed to delete tradesperson.')
    } finally {
      setDeletingId(null)
    }
  }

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
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
      {/* Main 2-Column Dashboard Layout matching Mockup */}
      <div className="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
        {/* LEFT COLUMN — Manage Tradespeople + Card Grid */}
        <div className="min-w-0">
          {/* Top Action Bar */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="section-title">{t('directory.title')}</h1>
              <p className="section-subtitle">{t('directory.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className="w-10 h-10 rounded-lg bg-white border border-slate-300 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:border-slate-400 transition-colors cursor-pointer"
                aria-label="Toggle filters"
                title="Toggle filters"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <Link href="/directory/new" className="btn-primary h-10 px-4 text-sm">
                <Plus className="w-4 h-4" aria-hidden="true" />
                {t('directory.list_service')}
              </Link>
            </div>
          </div>

          {/* Dark Glass Filter Bar */}
          {filtersOpen && (
            <Card className="p-4 sm:p-5 mb-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="relative">
                  <Search
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="dir-search"
                    name="q"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, trade, town..."
                    className="input pl-10"
                    aria-label="Search tradespeople"
                  />
                </div>

                <select
                  id="dir-category"
                  name="category"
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
                  id="dir-town"
                  name="town"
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
                  id="dir-sort"
                  name="sort"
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

              <div className="flex flex-wrap items-center justify-between gap-4 mt-4 pt-3.5 border-t border-slate-200">
                <div className="flex flex-wrap gap-5 items-center">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={teluguOnly}
                      onChange={(e) => setTeluguOnly(e.target.checked)}
                      className="w-4 h-4 accent-violet-500 rounded"
                    />
                    <Globe className="w-3.5 h-3.5 text-violet-400" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-200">Speaks Telugu</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={emergencyOnly}
                      onChange={(e) => setEmergencyOnly(e.target.checked)}
                      className="w-4 h-4 accent-fuchsia-500 rounded"
                    />
                    <Zap className="w-3.5 h-3.5 text-fuchsia-400" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-200">Emergency 24/7</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={vouchedOnly}
                      onChange={(e) => setVouchedOnly(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500 rounded"
                    />
                    <Star className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-200">Community Vouched</span>
                  </label>
                </div>

                {(searchQuery || category || town || teluguOnly || emergencyOnly || vouchedOnly) && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E3A8A] cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </Card>
          )}

          {/* Pro-Tips */}
          {categoryTips.length > 0 && (
            <section className="mb-6" aria-labelledby="pro-tips-heading">
              <h2
                id="pro-tips-heading"
                className="text-sm font-bold text-[#1D4ED8] mb-2.5 flex items-center gap-2"
              >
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

          {/* Results Grid */}
          {loading ? (
            <DirectorySkeletons />
          ) : error ? (
            <div role="alert" className="text-center py-16 text-danger">
              {error}
            </div>
          ) : filteredItems.length === 0 ? (
            <Card className="p-14 text-center">
              <div className="w-16 h-16 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-slate-400" aria-hidden="true" />
              </div>
              <h2 className="font-heading font-bold text-xl text-slate-900 mb-2">No Results Found</h2>
              <p className="text-slate-400 mb-6">
                Try adjusting your filters or broadening your search area.
              </p>
              <button type="button" onClick={clearFilters} className="btn-outline">
                Clear Filters
              </button>
            </Card>
          ) : (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-4">
                {filteredItems.length} result{filteredItems.length !== 1 ? 's' : ''} found
              </p>
              <div
                className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                role="list"
                aria-label="Tradesperson listings"
              >
                {filteredItems.map((item, idx) => {
                  const canEdit = Boolean(user && !user.isAnonymous && (user.uid === item.profile_id || isAdmin))
                  return (
                    <TradespersonCard
                      key={item.id}
                      tradesperson={item}
                      ringClass={AVATAR_RINGS[idx % AVATAR_RINGS.length]}
                      canEdit={canEdit}
                      isAdmin={isAdmin}
                      isDeleting={deletingId === item.id}
                      onDelete={() => void handleAdminDelete(item)}
                    />
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR — Analytics & Quick Help */}
        <aside className="space-y-5" aria-label="Directory insights">
          {/* Card 1: Coverage Overview */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading font-semibold text-slate-900 text-base">
                Directory Overview
              </h2>
              <Link
                href="/directory/new"
                className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#1D4ED8] hover:border-blue-300 transition-colors"
                aria-label="Add tradesperson"
              >
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex items-center gap-2 mb-4">
              <div
                className="h-3 rounded-full bg-[#1D4ED8] transition-all"
                style={{ width: `${Math.max(analytics.teluguPct, 18)}%` }}
              />
              <div className="h-3 flex-1 rounded-full bg-slate-200" />
            </div>

            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl font-heading font-bold text-slate-900">
                  {analytics.teluguCount}
                </div>
                <div className="text-xs text-slate-500">Telugu-Speaking</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-heading font-bold text-slate-900">
                  {analytics.total}
                </div>
                <div className="text-xs text-slate-500">Total Active</div>
              </div>
            </div>
          </Card>

          {/* Card 2: Trust & Availability Breakdown */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading font-semibold text-slate-900 text-base">
                Trust Breakdown
              </h2>
              <Link
                href="/profile#trust"
                className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#1D4ED8] hover:border-blue-300 transition-colors"
                aria-label="View Circle of Trust"
              >
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="h-2.5 rounded-full bg-[#1E3A8A]" />
              <div className="h-2.5 rounded-full bg-[#D97706]" />
              <div className="h-2.5 rounded-full bg-[#0F766E]" />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 py-2.5">
                <div className="text-lg font-heading font-bold text-slate-900">
                  {analytics.vouchedCount}
                </div>
                <div className="text-[11px] text-slate-500">Vouched</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 py-2.5">
                <div className="text-lg font-heading font-bold text-slate-900">
                  {analytics.emergencyCount}
                </div>
                <div className="text-[11px] text-slate-500">24/7 Pros</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 py-2.5">
                <div className="text-lg font-heading font-bold text-slate-900">
                  {TRADE_CATEGORIES.length}
                </div>
                <div className="text-[11px] text-slate-500">Categories</div>
              </div>
            </div>
          </Card>

          {/* Card 3: Executive Assistant / Quick Actions Card */}
          <div className="rounded-2xl p-5 bg-gradient-assistant shadow-elevated">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
                </div>
                <h2 className="font-heading font-semibold text-white text-base">
                  How can I help you?
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                type="button"
                onClick={() => setEmergencyOnly((v) => !v)}
                className="text-left p-3.5 rounded-xl bg-white/12 border border-white/20 hover:bg-white/20 transition-all cursor-pointer"
              >
                <Zap className="w-5 h-5 text-amber-300 mb-2.5" aria-hidden="true" />
                <div className="font-semibold text-xs text-white">Emergency 24/7</div>
                <div className="text-[11px] text-blue-100 mt-0.5">Filter urgent pros</div>
              </button>
              <Link
                href="/directory/new"
                className="text-left p-3.5 rounded-xl bg-white/12 border border-white/20 hover:bg-white/20 transition-all"
              >
                <HeartHandshake className="w-5 h-5 text-emerald-300 mb-2.5" aria-hidden="true" />
                <div className="font-semibold text-xs text-white">List a Service</div>
                <div className="text-[11px] text-blue-100 mt-0.5">Join directory</div>
              </Link>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                const q = aiQuickInput.trim()
                if (q) {
                  openChat(q, 'all')
                  setAiQuickInput('')
                } else {
                  openChat(undefined, 'directory')
                }
              }}
              className="relative"
            >
              <input
                id="dir-quick-search"
                name="quick_q"
                type="text"
                value={aiQuickInput}
                onChange={(e) => setAiQuickInput(e.target.value)}
                placeholder="Ask TFC AI anything..."
                className="w-full pl-4 pr-11 py-2.5 rounded-lg bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-300"
                aria-label="Ask TFC AI anything"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md bg-[#1E3A8A] text-white flex items-center justify-center hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                aria-label="Ask TFC AI"
                title="Ask TFC AI"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  )
}

function TradespersonCard({
  tradesperson: t,
  ringClass,
  canEdit,
  isAdmin,
  isDeleting,
  onDelete,
}: {
  tradesperson: TradespersonWithProfile
  ringClass: string
  canEdit: boolean
  isAdmin: boolean
  isDeleting: boolean
  onDelete: () => void
}) {
  const profile = t.profiles
  const categoryLabel = formatCategoryLabel(t.category)
  const displayTitle = t.business_name || profile.display_name
  const addedByName = t.added_by_name || profile.display_name || 'Community Member'
  const townLabel = profile.halton_town || t.service_area[0] || 'Halton'
  const rateLabel = t.diagnostic_fee
    ? `$${t.diagnostic_fee}`
    : t.hourly_rate
      ? `$${t.hourly_rate}/hr`
      : 'Quote'

  return (
    <article role="listitem" className="relative h-full">
      {(canEdit || isAdmin) && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          {canEdit && (
            <Link
              href={`/directory/${t.id}`}
              className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#1D4ED8] hover:border-blue-300 flex items-center justify-center transition-colors shadow-2xs"
              title="Edit tradesperson"
              aria-label={`Edit ${displayTitle}`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
          {isAdmin && (
            <button
              type="button"
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onDelete()
              }}
              className="w-7 h-7 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
              title="Delete tradesperson (Admin only)"
              aria-label={`Delete ${displayTitle}`}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      <Link href={`/directory/${t.id}`} className="block group h-full">
        <Card hover className="p-5 h-full flex flex-col items-center text-center">
          {/* Clean Executive Avatar */}
          <div className="relative mb-3.5">
            <div className={`w-14 h-14 rounded-full p-[2px] ${ringClass} group-hover:scale-105 transition-transform`}>
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#1E3A8A] font-heading font-bold text-lg">
                {displayTitle[0]?.toUpperCase() || 'T'}
              </div>
            </div>
            <span className="absolute bottom-0 right-0 p-0.5 rounded-full bg-white">
              <StatusDot status={profile.availability} />
            </span>
          </div>

          <h3 className="font-heading font-bold text-base text-slate-900 group-hover:text-[#1D4ED8] transition-colors line-clamp-1">
            {displayTitle}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1 font-medium">
            {categoryLabel}
          </p>
          <p className="inline-flex items-center justify-center gap-1 text-[11px] text-[#0F766E] mt-1 line-clamp-1 font-medium">
            <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Added by {addedByName}</span>
          </p>

          <div className="flex flex-wrap justify-center gap-1.5 my-3">
            {t.speaks_telugu && (
              <Badge variant="teal" icon={<Globe className="w-3 h-3" />}>
                Telugu
              </Badge>
            )}
            {t.emergency_24_7 && (
              <Badge variant="orange" icon={<Zap className="w-3 h-3" />}>
                24/7
              </Badge>
            )}
            {t.community_vouched && <VouchedBadge />}
          </div>

          {t.total_reviews > 0 && (
            <StarRating
              rating={t.avg_rating}
              reviewCount={t.total_reviews}
              size="sm"
              className="mb-3 justify-center"
            />
          )}

          {/* 3-Column Bottom Meta Row */}
          <div className="grid grid-cols-3 gap-2 w-full mt-auto pt-3.5 border-t border-slate-100 text-center">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Town</div>
              <div className="text-xs font-semibold text-slate-700 truncate mt-0.5">
                {townLabel}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Trade</div>
              <div className="text-xs font-semibold text-slate-700 truncate mt-0.5">
                {categoryLabel}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Rate</div>
              <div className="text-xs font-semibold text-[#1D4ED8] truncate mt-0.5">
                {rateLabel}
              </div>
            </div>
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
    <details className="group bg-blue-50/70 border border-blue-200 rounded-xl overflow-hidden">
      <summary className="flex items-center justify-between px-4 py-3 cursor-pointer list-none select-none hover:bg-blue-50 transition-colors">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-blue-800 bg-blue-100 px-2.5 py-0.5 rounded-full">
            {tipTypeLabel[tip.tip_type] ?? '💡 Pro Tip'}
          </span>
          <span className="font-semibold text-slate-900 text-sm">{title}</span>
          {tip.gta_avg_rate && (
            <span className="text-xs text-slate-500 ml-1">~${tip.gta_avg_rate}</span>
          )}
        </div>
        <span className="text-slate-500 text-xs group-open:rotate-180 transition-transform" aria-hidden="true">
          ▼
        </span>
      </summary>
      <div className="px-4 pb-4 pt-2 text-sm text-slate-700 whitespace-pre-line leading-relaxed border-t border-blue-100 bg-white">
        {body}
      </div>
    </details>
  )
}

function DirectorySkeletons() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading...">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="p-5 flex flex-col items-center">
          <Skeleton className="w-16 h-16 rounded-full mb-3" />
          <Skeleton className="h-4 w-2/3 mb-2" />
          <Skeleton className="h-3 w-1/2 mb-4" />
          <Skeleton className="h-8 w-full mt-2" />
        </Card>
      ))}
    </div>
  )
}
