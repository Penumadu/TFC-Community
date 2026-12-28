'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { Search, SlidersHorizontal, MapPin, Users, Heart, ExternalLink, Plus, Clock } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { offlineDB } from '@/lib/db/offline'
import { useAuth } from '@/lib/auth/AuthContext'
import { useT } from '@/lib/i18n/LanguageContext'
import { Badge, Card, Skeleton, StarRating } from '@/components/ui/index'
import {
  VENUE_CITIES,
  VENUE_TYPES,
  formatVenueTypeLabel,
  normalizeVenue,
  type Venue,
} from '@/lib/types/domain'

export default function VenuesClient() {
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const { t } = useT()

  const [verifiedVenues, setVerifiedVenues] = useState<Venue[]>([])
  const [myPendingVenues, setMyPendingVenues] = useState<Venue[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '')
  const [city, setCity] = useState(searchParams.get('city') ?? '')
  const [venueType, setVenueType] = useState(searchParams.get('venue_type') ?? '')
  const [minCapacity, setMinCapacity] = useState(searchParams.get('capacity') ?? '')
  const [vegKitchen, setVegKitchen] = useState(searchParams.get('veg_kitchen') === 'true')
  const [extCatering, setExtCatering] = useState(searchParams.get('ext_catering') === 'true')
  const [alcoholAllowed, setAlcoholAllowed] = useState(searchParams.get('alcohol') === 'true')
  const [sortBy, setSortBy] = useState<'rating' | 'capacity' | 'newest'>('rating')

  const loadVenues = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const publicSnap = await getDocs(
        query(
          collection(db, 'venues'),
          where('is_active', '==', true),
          where('admin_verified', '==', true)
        )
      )
      const list = publicSnap.docs.map((d) => normalizeVenue(d.id, d.data()))
      setVerifiedVenues(list)

      // Cache verified venues for offline viewing
      const now = Date.now()
      void offlineDB.venues
        .bulkPut(
          list.map((v) => ({
            id: v.id,
            name: v.name,
            venue_type: v.venue_type,
            address: v.address,
            city: v.city,
            max_capacity: v.max_capacity,
            pricing_notes: v.pricing_notes,
            external_catering_allowed: v.external_catering_allowed,
            vegetarian_kitchen: v.vegetarian_kitchen,
            dedicated_veg_kitchen: v.dedicated_veg_kitchen,
            alcohol_allowed: v.alcohol_allowed,
            parking_capacity: v.parking_capacity,
            noise_curfew: v.noise_curfew,
            special_rules: v.special_rules,
            photo_urls: v.photo_urls,
            avg_rating: v.avg_rating,
            admin_verified: v.admin_verified,
            cached_at: now,
          }))
        )
        .catch(() => {})

      if (user) {
        const mineSnap = await getDocs(
          query(collection(db, 'venues'), where('submitted_by', '==', user.uid))
        ).catch(() => null)
        if (mineSnap) {
          const pending = mineSnap.docs
            .map((d) => normalizeVenue(d.id, d.data()))
            .filter((v) => v.is_active && !v.admin_verified)
          setMyPendingVenues(pending)
        }
      }
    } catch (err) {
      console.error('Failed to load venues:', err)
      const cached = await offlineDB.venues.toArray().catch(() => [])
      if (cached.length > 0) {
        setVerifiedVenues(
          cached.map((c) =>
            normalizeVenue(c.id, { ...c, is_active: true, total_reviews: 0 })
          )
        )
      } else {
        setError('Error loading venues. Please refresh and try again.')
      }
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadVenues()
    }, 0)
    return () => clearTimeout(t)
  }, [loadVenues])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const capNum = parseInt(minCapacity, 10)
    const list = verifiedVenues.filter((v) => {
      if (city && v.city !== city) return false
      if (venueType && v.venue_type !== venueType) return false
      if (!Number.isNaN(capNum) && (v.max_capacity ?? 0) < capNum) return false
      if (vegKitchen && !v.dedicated_veg_kitchen) return false
      if (extCatering && !v.external_catering_allowed) return false
      if (alcoholAllowed && !v.alcohol_allowed) return false
      if (q) {
        const hay = [v.name, v.description, v.address, v.city, v.special_rules, formatVenueTypeLabel(v.venue_type)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'capacity') return (b.max_capacity ?? 0) - (a.max_capacity ?? 0)
      if (sortBy === 'newest') return (b.created_at ?? '').localeCompare(a.created_at ?? '')
      if (b.avg_rating !== a.avg_rating) return b.avg_rating - a.avg_rating
      return b.total_reviews - a.total_reviews
    })
  }, [alcoholAllowed, city, extCatering, minCapacity, searchQuery, sortBy, vegKitchen, venueType, verifiedVenues])

  const clearFilters = () => {
    setSearchQuery('')
    setCity('')
    setVenueType('')
    setMinCapacity('')
    setVegKitchen(false)
    setExtCatering(false)
    setAlcoholAllowed(false)
    setSortBy('rating')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="section-title flex items-center gap-3">
            <MapPin className="w-7 h-7 text-secondary" aria-hidden="true" />
            {t('venues.title')}
          </h1>
          <p className="section-subtitle">
            {t('venues.subtitle')}
          </p>
        </div>
        <Link href="/venues/new" className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('venues.submit_venue')}
        </Link>
      </div>

      {/* Submitter's pending venues notice */}
      {myPendingVenues.length > 0 && (
        <div className="mb-6 bg-primary-50 border border-primary-200 rounded-xl p-4">
          <div className="flex items-center gap-2 font-semibold text-primary-dark text-sm mb-2">
            <Clock className="w-4 h-4" aria-hidden="true" />
            Your Pending Venue Submissions ({myPendingVenues.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {myPendingVenues.map((v) => (
              <Link
                key={v.id}
                href={`/venues/${v.id}`}
                className="inline-flex items-center gap-1.5 text-xs bg-white/[0.06] border border-primary-200 px-3 py-1 rounded-full text-slate-200 hover:bg-primary/20"
              >
                {v.name} ({v.city}) — Awaiting Admin Approval
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-white/[0.08] shadow-card p-5 mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-secondary" aria-hidden="true" />
            <span className="font-semibold text-text text-sm">Filter Venues</span>
          </div>
          {(searchQuery || city || venueType || minCapacity || vegKitchen || extCatering || alcoholAllowed) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-secondary hover:underline cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" aria-hidden="true" />
            <input
              id="venue-search"
              name="q"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, address..."
              className="input pl-9"
              aria-label="Search venues"
            />
          </div>

          <select id="venue-city" name="city" value={city} onChange={(e) => setCity(e.target.value)} className="input" aria-label="Filter by city">
            <option value="">All Cities</option>
            {VENUE_CITIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select id="venue-type" name="venue_type" value={venueType} onChange={(e) => setVenueType(e.target.value)} className="input" aria-label="Filter by venue type">
            <option value="">All Types</option>
            {VENUE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select id="venue-capacity" name="capacity" value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)} className="input" aria-label="Filter by minimum capacity">
            <option value="">Any Capacity</option>
            <option value="50">50+ Guests</option>
            <option value="100">100+ Guests</option>
            <option value="200">200+ Guests</option>
            <option value="500">500+ Guests</option>
          </select>

          <select
            id="venue-sort"
            name="sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'capacity' | 'newest')}
            className="input"
            aria-label="Sort venues"
          >
            <option value="rating">Highest Rated</option>
            <option value="capacity">Largest Capacity</option>
            <option value="newest">Newest Added</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-5 items-center mt-4 pt-4 border-t border-white/[0.08]">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={vegKitchen}
              onChange={(e) => setVegKitchen(e.target.checked)}
              className="w-4 h-4 accent-success rounded"
            />
            <Heart className="w-3.5 h-3.5 text-success" aria-hidden="true" />
            <span className="text-sm font-medium text-text">Dedicated Pure Veg Kitchen</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={extCatering}
              onChange={(e) => setExtCatering(e.target.checked)}
              className="w-4 h-4 accent-secondary rounded"
            />
            <span className="text-sm font-medium text-text">External Catering Allowed</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alcoholAllowed}
              onChange={(e) => setAlcoholAllowed(e.target.checked)}
              className="w-4 h-4 accent-warning rounded"
            />
            <span className="text-sm font-medium text-text">Alcohol Allowed</span>
          </label>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <VenueSkeletons />
      ) : error ? (
        <div role="alert" className="text-center py-16 text-danger">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full bg-white/[0.06] flex items-center justify-center mx-auto mb-4">
            <MapPin className="w-8 h-8 text-gray-400" aria-hidden="true" />
          </div>
          <h2 className="font-heading font-bold text-xl text-text mb-2">No Venues Found</h2>
          <p className="text-text-muted mb-6">Try adjusting your filters to find more spaces.</p>
          <button type="button" onClick={clearFilters} className="btn-outline">
            Clear Filters
          </button>
        </div>
      ) : (
        <div>
          <p className="text-sm text-text-muted mb-4">
            {filtered.length} verified venue{filtered.length !== 1 ? 's' : ''} found
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list" aria-label="Venue listings">
            {filtered.map((v) => (
              <VenueCard key={v.id} venue={v} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function VenueCard({ venue: v }: { venue: Venue }) {
  const typeLabel = formatVenueTypeLabel(v.venue_type)

  return (
    <article role="listitem" className="h-full">
      <Link href={`/venues/${v.id}`} className="block group h-full">
        <Card hover className="h-full flex flex-col">
          <div className="aspect-video bg-white/[0.06] relative overflow-hidden flex-shrink-0">
            {v.photo_urls.length > 0 ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={v.photo_urls[0]}
                alt={`Photo of ${v.name}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full bg-gradient-teal flex items-center justify-center">
                <MapPin className="w-10 h-10 text-white/60" />
              </div>
            )}
            <div className="absolute top-3 left-3 bg-[#090A14]/85 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-xs font-semibold text-violet-200 shadow-sm">
              {v.city}
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col">
            <div className="mb-3">
              <h3 className="font-heading font-bold text-lg text-text group-hover:text-secondary transition-colors line-clamp-1">
                {v.name}
              </h3>
              <p className="text-sm text-text-muted">{typeLabel}</p>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-4">
              {v.dedicated_veg_kitchen && (
                <Badge variant="green" icon={<Heart className="w-3 h-3" />}>Pure Veg Kitchen</Badge>
              )}
              {v.external_catering_allowed && <Badge variant="teal">Ext. Catering</Badge>}
              {v.max_capacity && (
                <Badge variant="gray" icon={<Users className="w-3 h-3" />}>Up to {v.max_capacity}</Badge>
              )}
            </div>

            {v.total_reviews > 0 && (
              <StarRating rating={v.avg_rating} reviewCount={v.total_reviews} size="sm" className="mb-4" />
            )}

            <div className="mt-auto pt-4 border-t border-white/[0.08] flex items-center justify-between text-sm">
              <div className="font-medium text-text">
                {v.hourly_rate
                  ? `$${v.hourly_rate}/hr`
                  : v.full_day_rate
                    ? `$${v.full_day_rate}/day`
                    : 'Contact for pricing'}
              </div>
              {v.website_url && (
                <span className="text-secondary-light flex items-center gap-1">
                  Website <ExternalLink className="w-3 h-3" />
                </span>
              )}
            </div>
          </div>
        </Card>
      </Link>
    </article>
  )
}

function VenueSkeletons() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading...">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-surface rounded-card border border-white/[0.08] shadow-card overflow-hidden">
          <Skeleton className="w-full aspect-video rounded-none" />
          <div className="p-5">
            <Skeleton className="h-5 w-3/4 mb-2" />
            <Skeleton className="h-4 w-1/2 mb-4" />
            <Skeleton lines={2} className="mb-4" />
            <Skeleton className="h-4 w-full mt-4" />
          </div>
        </div>
      ))}
    </div>
  )
}
