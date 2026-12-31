// Canonical domain types, option arrays, and legacy-document normalizers

export type UserTier = 'tier1_browser' | 'tier2_poster' | 'tier3_childcare'
export type VouchStatus = 'pending' | 'accepted' | 'rejected' | 'expired'
export type VscStatus = 'pending' | 'approved' | 'rejected' | 'expired' | null
export type HandshakeStatus = 'requested' | 'accepted_by_one' | 'unlocked' | 'declined' | 'expired'
export type AvailabilityStatus = 'available' | 'busy' | 'emergency_available' | 'offline'
export type TradeCategory =
  | 'plumber'
  | 'electrician'
  | 'hvac'
  | 'carpenter'
  | 'painter'
  | 'landscaper'
  | 'cleaner'
  | 'mover'
  | 'handyman'
  | 'appliance_repair'
  | 'locksmith'
  | 'pest_control'
  | 'roofing'
  | 'flooring'
  | 'home_inspector'
  | 'mortgage_agent'
  | 'other'
export type VenueType =
  | 'community_hall'
  | 'school_auditorium'
  | 'banquet_hall'
  | 'temple_hall'
  | 'park_pavilion'
  | 'other'
export type ChildcareType = 'babysitter' | 'nanny' | 'auntie' | 'student' | 'co_op_parent'
export type CoopTransactionType = 'credit' | 'debit'
export type SchoolBoard = 'HDSB' | 'HDCSB' | 'Other'
export type TipType = 'market_rate' | 'interview_question' | 'bargaining_strategy' | 'compliance' | 'general'
export type HandshakeContextType = 'tradesperson' | 'childcare' | 'coop' | 'bus_buddy' | 'venue'
export type ReviewCollection = 'reviews' | 'venue_reviews' | 'childcare_reviews'
export type EntityCollection = 'tradespeople' | 'venues' | 'childcare_providers'

export interface UserProfile {
  id: string
  display_name: string
  phone_verified: boolean
  tier: UserTier
  languages: string[]
  location_label: string | null
  halton_town: string | null
  vsc_status: VscStatus
  vsc_uploaded_at?: string | null
  vsc_verified_at?: string | null
  vsc_expiry?: string | null
  availability: AvailabilityStatus
  emergency_note?: string | null
  avatar_url?: string | null
  bio?: string | null
  is_admin: boolean
  is_suspended: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface PrivateContact {
  phone?: string | null
  email?: string | null
  preferred_method?: 'phone' | 'whatsapp' | 'email' | 'text'
  updated_at?: string | null
}

export interface Tradesperson {
  id: string
  profile_id: string
  added_by_name?: string | null
  business_name: string | null
  category: TradeCategory
  subcategories?: string[]
  speaks_telugu: boolean
  emergency_24_7: boolean
  community_vouched: boolean
  description: string | null
  service_area: string[]
  years_experience: number | null
  license_number: string | null
  insurance_verified: boolean
  diagnostic_fee: number | null
  hourly_rate: number | null
  avg_rating: number
  total_reviews: number
  is_active: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface TradespersonWithProfile extends Tradesperson {
  profiles: {
    id: string
    display_name: string
    location_label: string | null
    halton_town: string | null
    avatar_url: string | null
    availability: AvailabilityStatus
    emergency_note?: string | null
    tier?: UserTier
  }
}

export interface Venue {
  id: string
  name: string
  venue_type: VenueType
  description: string | null
  address: string
  city: string
  max_capacity: number | null
  pricing_notes: string | null
  hourly_rate: number | null
  full_day_rate: number | null
  deposit_required: number | null
  external_catering_allowed: boolean
  vegetarian_kitchen: boolean
  dedicated_veg_kitchen: boolean
  alcohol_allowed: boolean
  fire_permit_available: boolean
  parking_capacity: number | null
  accessibility_compliant: boolean
  noise_curfew: string | null
  special_rules: string | null
  contact_phone: string | null
  contact_email: string | null
  website_url: string | null
  photo_urls: string[]
  avg_rating: number
  total_reviews: number
  is_active: boolean
  submitted_by: string | null
  admin_verified: boolean
  rejected_at?: string | null
  rejection_reason?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ChildcareProvider {
  id: string
  profile_id: string
  provider_type: ChildcareType
  years_experience: number | null
  languages_spoken: string[]
  pure_vegetarian: boolean
  peanut_free: boolean
  other_dietary_notes: string | null
  first_aid_certified: boolean
  cpr_certified: boolean
  age_groups_served: string[]
  max_children: number
  hourly_rate: number | null
  is_volunteer: boolean
  available_days: string[]
  available_hours: string | null
  emergency_available: boolean
  vsc_verified: boolean
  description: string | null
  avg_rating: number
  total_reviews: number
  is_active: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface ChildcareProviderWithProfile extends ChildcareProvider {
  profiles: {
    id: string
    display_name: string
    location_label: string | null
    halton_town: string | null
    avatar_url: string | null
    availability: AvailabilityStatus
    vsc_status?: VscStatus
    tier?: UserTier
  }
}

export interface Review {
  id: string
  entity_id: string
  reviewer_id: string
  reviewer_name?: string
  rating: number
  title: string | null
  body: string | null
  is_flagged: boolean
  flag_reason?: string | null
  is_approved: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface ProTip {
  id: string
  category: TradeCategory
  title_en: string
  title_te: string | null
  body_en: string
  body_te: string | null
  tip_type: TipType
  gta_avg_rate: number | null
  source_url?: string | null
  sort_order: number
  is_active: boolean
}

export interface CoopLedgerEntry {
  id: string
  parent_id: string
  counterpart_id: string
  transaction_type: CoopTransactionType
  hours: number
  description: string | null
  confirmed_by_parent: boolean
  confirmed_by_counterpart: boolean
  declined?: boolean
  session_date: string
  created_at?: string | null
  updated_at?: string | null
  counterpart?: {
    display_name: string
    avatar_url?: string | null
  }
  parent?: {
    display_name: string
    avatar_url?: string | null
  }
}

export interface CoopBalance {
  balance: number
  hours_earned: number
  hours_spent: number
  updated_at?: string | null
}

export interface BusBuddyMatch {
  id: string
  parent_a_id: string
  parent_b_id?: string | null
  parent_name?: string
  school_board: SchoolBoard
  school_name: string
  pickup_zone_label: string
  days_matched: string[]
  notes: string | null
  is_active: boolean
  created_at?: string | null
  updated_at?: string | null
}

export interface HandshakeRequest {
  id: string
  requester_id: string
  responder_id: string
  context_type: HandshakeContextType
  context_id: string | null
  context_label?: string | null
  status: HandshakeStatus
  requester_message: string | null
  responder_message: string | null
  requester_accepted_at: string | null
  responder_accepted_at: string | null
  unlocked_at: string | null
  expires_at: string
  created_at: string | null
  updated_at?: string | null
}

export interface HandshakeContact {
  display_name: string
  phone?: string | null
  email?: string | null
  preferred_method?: string | null
  note?: string | null
  updated_at?: string | null
}

export interface Vouch {
  id: string
  voucher_id: string
  vouchee_id: string
  status: VouchStatus
  vouch_message: string | null
  created_at: string | null
  resolved_at?: string | null
  voucher_name?: string
  vouchee_name?: string
}

export interface VscSubmission {
  id: string
  user_id: string
  display_name?: string
  reference_number: string
  issuing_agency: string
  issue_date: string
  expiry_date: string
  attested: boolean
  status: 'pending' | 'approved' | 'rejected'
  admin_note?: string | null
  submitted_at: string
  reviewed_at?: string | null
  reviewed_by?: string | null
}

// ─── Option Lists ─────────────────────────────────────────────────────────────

export const TRADE_CATEGORIES: { value: TradeCategory; label: string }[] = [
  { value: 'plumber', label: 'Plumber' },
  { value: 'electrician', label: 'Electrician' },
  { value: 'hvac', label: 'HVAC' },
  { value: 'carpenter', label: 'Carpenter' },
  { value: 'painter', label: 'Painter' },
  { value: 'landscaper', label: 'Landscaper' },
  { value: 'cleaner', label: 'Cleaner' },
  { value: 'mover', label: 'Mover' },
  { value: 'handyman', label: 'Handyman' },
  { value: 'appliance_repair', label: 'Appliance Repair' },
  { value: 'locksmith', label: 'Locksmith' },
  { value: 'pest_control', label: 'Pest Control' },
  { value: 'roofing', label: 'Roofing' },
  { value: 'flooring', label: 'Flooring' },
  { value: 'home_inspector', label: 'Home Inspector' },
  { value: 'mortgage_agent', label: 'Mortgage Agent' },
  { value: 'other', label: 'Other' },
]

export const HALTON_TOWNS = [
  { value: 'Milton', label: 'Milton' },
  { value: 'Oakville', label: 'Oakville' },
  { value: 'Burlington', label: 'Burlington' },
  { value: 'Halton Hills', label: 'Halton Hills' },
  { value: 'GTA-Other', label: 'Greater GTA' },
] as const

export const VENUE_CITIES = [
  { value: 'Milton', label: 'Milton' },
  { value: 'Oakville', label: 'Oakville' },
  { value: 'Burlington', label: 'Burlington' },
  { value: 'Halton Hills', label: 'Halton Hills' },
  { value: 'Mississauga', label: 'Mississauga' },
  { value: 'Brampton', label: 'Brampton' },
  { value: 'Toronto', label: 'Toronto' },
  { value: 'Other', label: 'Other' },
] as const

export const VENUE_TYPES: { value: VenueType; label: string }[] = [
  { value: 'community_hall', label: 'Community Hall' },
  { value: 'school_auditorium', label: 'School Auditorium' },
  { value: 'banquet_hall', label: 'Banquet Hall' },
  { value: 'temple_hall', label: 'Temple Hall' },
  { value: 'park_pavilion', label: 'Park Pavilion' },
  { value: 'other', label: 'Other' },
]

export const PROVIDER_TYPES: { value: ChildcareType; label: string }[] = [
  { value: 'babysitter', label: 'Babysitter' },
  { value: 'nanny', label: 'Nanny' },
  { value: 'auntie', label: 'Community Auntie' },
  { value: 'student', label: 'Student Sitter' },
  { value: 'co_op_parent', label: 'Co-op Parent' },
]

export const AVAILABILITY_OPTIONS: { value: AvailabilityStatus; label: string; description: string }[] = [
  { value: 'available', label: 'Available', description: 'Open to community requests' },
  { value: 'emergency_available', label: 'Emergency Available', description: 'Available for urgent help today' },
  { value: 'busy', label: 'Busy', description: 'Limited availability right now' },
  { value: 'offline', label: 'Offline', description: 'Not accepting requests' },
]

export const SCHOOL_BOARDS: { value: SchoolBoard; label: string }[] = [
  { value: 'HDSB', label: 'HDSB (Halton District School Board)' },
  { value: 'HDCSB', label: 'HDCSB (Halton Catholic DSB)' },
  { value: 'Other', label: 'Other / Private' },
]

export const COMMON_LANGUAGES = ['Telugu', 'English', 'Hindi', 'Tamil', 'Kannada', 'Malayalam'] as const
export const AGE_GROUPS = ['Infant (0-1)', 'Toddler (1-3)', 'Preschool (3-5)', 'School Age (6-12)'] as const
export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

// ─── Normalizers (backward-compatible with legacy Firestore docs) ─────────────

export function normalizeTimestamp(raw: unknown): string | null {
  if (!raw) return null
  if (typeof raw === 'string') return raw
  if (typeof raw === 'number') return new Date(raw).toISOString()
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as { toDate?: () => Date; seconds?: number }
    if (typeof obj.toDate === 'function') return obj.toDate().toISOString()
    if (typeof obj.seconds === 'number') return new Date(obj.seconds * 1000).toISOString()
  }
  return null
}

export function normalizeTradeCategory(raw: unknown): TradeCategory {
  const val = String(raw ?? '').trim().toLowerCase()
  const map: Record<string, TradeCategory> = {
    plumbing: 'plumber',
    plumber: 'plumber',
    electrical: 'electrician',
    electrician: 'electrician',
    hvac: 'hvac',
    carpentry: 'carpenter',
    carpenter: 'carpenter',
    painting: 'painter',
    painter: 'painter',
    landscaping: 'landscaper',
    landscaper: 'landscaper',
    cleaning: 'cleaner',
    cleaner: 'cleaner',
    moving: 'mover',
    mover: 'mover',
    handyman: 'handyman',
    appliance_repair: 'appliance_repair',
    'appliance repair': 'appliance_repair',
    locksmith: 'locksmith',
    pest_control: 'pest_control',
    'pest control': 'pest_control',
    roofing: 'roofing',
    flooring: 'flooring',
    home_inspector: 'home_inspector',
    'home inspector': 'home_inspector',
    mortgage_agent: 'mortgage_agent',
    'mortgage agent': 'mortgage_agent',
    'mortgage broker': 'mortgage_agent',
  }
  return map[val] ?? 'other'
}

export function normalizeVenueType(raw: unknown): VenueType {
  const val = String(raw ?? '').trim().toLowerCase()
  const map: Record<string, VenueType> = {
    hall: 'community_hall',
    community_hall: 'community_hall',
    'community hall': 'community_hall',
    school_auditorium: 'school_auditorium',
    'school auditorium': 'school_auditorium',
    banquet_hall: 'banquet_hall',
    'banquet hall': 'banquet_hall',
    restaurant: 'banquet_hall',
    temple: 'temple_hall',
    temple_hall: 'temple_hall',
    'temple hall': 'temple_hall',
    park: 'park_pavilion',
    park_pavilion: 'park_pavilion',
    'park pavilion': 'park_pavilion',
  }
  return map[val] ?? 'other'
}

export function normalizeProviderType(raw: unknown): ChildcareType {
  const val = String(raw ?? '').trim().toLowerCase()
  const map: Record<string, ChildcareType> = {
    babysitter: 'babysitter',
    'home daycare': 'babysitter',
    nanny: 'nanny',
    'nanny/babysitter': 'nanny',
    'licensed facility': 'nanny',
    auntie: 'auntie',
    'community auntie': 'auntie',
    student: 'student',
    'student sitter': 'student',
    'tutor & care': 'student',
    co_op_parent: 'co_op_parent',
    'co-op parent': 'co_op_parent',
  }
  return map[val] ?? 'babysitter'
}

export function normalizeAvailability(raw: unknown): AvailabilityStatus {
  const val = String(raw ?? '').trim().toLowerCase()
  if (val === 'online' || val === 'available') return 'available'
  if (val === 'emergency_available') return 'emergency_available'
  if (val === 'busy') return 'busy'
  return 'offline'
}

export function normalizeProfile(id: string, data: Record<string, unknown>): UserProfile {
  const tierRaw = String(data.tier ?? 'tier1_browser')
  const tier: UserTier =
    tierRaw === 'tier2_poster' || tierRaw === 'tier3_childcare' ? tierRaw : 'tier1_browser'
  const vscRaw = data.vsc_status
  const vsc_status: VscStatus =
    vscRaw === 'pending' || vscRaw === 'approved' || vscRaw === 'rejected' || vscRaw === 'expired'
      ? vscRaw
      : null

  return {
    id,
    display_name: typeof data.display_name === 'string' && data.display_name.trim() ? data.display_name : 'Community Member',
    phone_verified: Boolean(data.phone_verified),
    tier,
    languages: Array.isArray(data.languages) ? data.languages.map(String) : ['English'],
    location_label: typeof data.location_label === 'string' ? data.location_label : null,
    halton_town: typeof data.halton_town === 'string' ? data.halton_town : null,
    vsc_status,
    vsc_uploaded_at: normalizeTimestamp(data.vsc_uploaded_at),
    vsc_verified_at: normalizeTimestamp(data.vsc_verified_at),
    vsc_expiry: typeof data.vsc_expiry === 'string' ? data.vsc_expiry : null,
    availability: normalizeAvailability(data.availability),
    emergency_note: typeof data.emergency_note === 'string' ? data.emergency_note : null,
    avatar_url: typeof data.avatar_url === 'string' ? data.avatar_url : null,
    bio: typeof data.bio === 'string' ? data.bio : null,
    is_admin: data.is_admin === true,
    is_suspended: data.is_suspended === true,
    created_at: normalizeTimestamp(data.created_at),
    updated_at: normalizeTimestamp(data.updated_at),
  }
}

export function normalizeTradesperson(id: string, data: Record<string, unknown>): Tradesperson {
  const businessName =
    typeof data.business_name === 'string'
      ? data.business_name
      : typeof data.company_name === 'string'
        ? data.company_name
        : null
  const description =
    typeof data.description === 'string'
      ? data.description
      : typeof data.short_description === 'string'
        ? data.short_description
        : null

  return {
    id,
    profile_id: typeof data.profile_id === 'string' ? data.profile_id : '',
    added_by_name:
      typeof data.added_by_name === 'string' && data.added_by_name.trim()
        ? data.added_by_name.trim()
        : null,
    business_name: businessName,
    category: normalizeTradeCategory(data.category),
    subcategories: Array.isArray(data.subcategories) ? data.subcategories.map(String) : [],
    speaks_telugu: Boolean(data.speaks_telugu),
    emergency_24_7: Boolean(data.emergency_24_7),
    community_vouched: Boolean(data.community_vouched),
    description,
    service_area: Array.isArray(data.service_area) ? data.service_area.map(String) : [],
    years_experience: typeof data.years_experience === 'number' ? data.years_experience : null,
    license_number: typeof data.license_number === 'string' ? data.license_number : null,
    insurance_verified: Boolean(data.insurance_verified),
    diagnostic_fee: typeof data.diagnostic_fee === 'number' ? data.diagnostic_fee : null,
    hourly_rate: typeof data.hourly_rate === 'number' ? data.hourly_rate : null,
    avg_rating: typeof data.avg_rating === 'number' ? data.avg_rating : 0,
    total_reviews: typeof data.total_reviews === 'number' ? data.total_reviews : 0,
    is_active: data.is_active !== false,
    created_at: normalizeTimestamp(data.created_at),
    updated_at: normalizeTimestamp(data.updated_at),
  }
}

export function normalizeVenue(id: string, data: Record<string, unknown>): Venue {
  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Unnamed Venue',
    venue_type: normalizeVenueType(data.venue_type),
    description: typeof data.description === 'string' ? data.description : null,
    address: typeof data.address === 'string' ? data.address : '',
    city: typeof data.city === 'string' ? data.city : 'Milton',
    max_capacity: typeof data.max_capacity === 'number' ? data.max_capacity : null,
    pricing_notes: typeof data.pricing_notes === 'string' ? data.pricing_notes : null,
    hourly_rate: typeof data.hourly_rate === 'number' ? data.hourly_rate : null,
    full_day_rate: typeof data.full_day_rate === 'number' ? data.full_day_rate : null,
    deposit_required: typeof data.deposit_required === 'number' ? data.deposit_required : null,
    external_catering_allowed: Boolean(data.external_catering_allowed),
    vegetarian_kitchen: Boolean(data.vegetarian_kitchen || data.dedicated_veg_kitchen),
    dedicated_veg_kitchen: Boolean(data.dedicated_veg_kitchen),
    alcohol_allowed: Boolean(data.alcohol_allowed),
    fire_permit_available: Boolean(data.fire_permit_available),
    parking_capacity: typeof data.parking_capacity === 'number' ? data.parking_capacity : null,
    accessibility_compliant: data.accessibility_compliant !== false,
    noise_curfew: typeof data.noise_curfew === 'string' ? data.noise_curfew : null,
    special_rules: typeof data.special_rules === 'string' ? data.special_rules : null,
    contact_phone: typeof data.contact_phone === 'string' ? data.contact_phone : null,
    contact_email: typeof data.contact_email === 'string' ? data.contact_email : null,
    website_url: typeof data.website_url === 'string' ? data.website_url : null,
    photo_urls: Array.isArray(data.photo_urls) ? data.photo_urls.map(String) : [],
    avg_rating: typeof data.avg_rating === 'number' ? data.avg_rating : 0,
    total_reviews: typeof data.total_reviews === 'number' ? data.total_reviews : 0,
    is_active: data.is_active !== false,
    submitted_by: typeof data.submitted_by === 'string' ? data.submitted_by : null,
    admin_verified: data.admin_verified === true,
    rejected_at: normalizeTimestamp(data.rejected_at),
    rejection_reason: typeof data.rejection_reason === 'string' ? data.rejection_reason : null,
    created_at: normalizeTimestamp(data.created_at),
    updated_at: normalizeTimestamp(data.updated_at),
  }
}

export function normalizeChildcareProvider(id: string, data: Record<string, unknown>): ChildcareProvider {
  return {
    id,
    profile_id: typeof data.profile_id === 'string' ? data.profile_id : '',
    provider_type: normalizeProviderType(data.provider_type),
    years_experience: typeof data.years_experience === 'number' ? data.years_experience : null,
    languages_spoken: Array.isArray(data.languages_spoken) ? data.languages_spoken.map(String) : ['English'],
    pure_vegetarian: Boolean(data.pure_vegetarian),
    peanut_free: Boolean(data.peanut_free),
    other_dietary_notes: typeof data.other_dietary_notes === 'string' ? data.other_dietary_notes : null,
    first_aid_certified: Boolean(data.first_aid_certified),
    cpr_certified: Boolean(data.cpr_certified),
    age_groups_served: Array.isArray(data.age_groups_served) ? data.age_groups_served.map(String) : [],
    max_children: typeof data.max_children === 'number' ? data.max_children : 2,
    hourly_rate: typeof data.hourly_rate === 'number' ? data.hourly_rate : null,
    is_volunteer: Boolean(data.is_volunteer),
    available_days: Array.isArray(data.available_days) ? data.available_days.map(String) : [],
    available_hours: typeof data.available_hours === 'string' ? data.available_hours : null,
    emergency_available: Boolean(data.emergency_available),
    vsc_verified: Boolean(data.vsc_verified),
    description: typeof data.description === 'string' ? data.description : null,
    avg_rating: typeof data.avg_rating === 'number' ? data.avg_rating : 0,
    total_reviews: typeof data.total_reviews === 'number' ? data.total_reviews : 0,
    is_active: data.is_active !== false,
    created_at: normalizeTimestamp(data.created_at),
    updated_at: normalizeTimestamp(data.updated_at),
  }
}

export function normalizeCoopEntry(id: string, data: Record<string, unknown>): CoopLedgerEntry {
  const hours =
    typeof data.hours === 'number'
      ? data.hours
      : typeof data.hours_exchanged === 'number'
        ? data.hours_exchanged
        : 0
  const description =
    typeof data.description === 'string'
      ? data.description
      : typeof data.notes === 'string'
        ? data.notes
        : null
  const txType: CoopTransactionType = data.transaction_type === 'debit' ? 'debit' : 'credit'

  return {
    id,
    parent_id: typeof data.parent_id === 'string' ? data.parent_id : '',
    counterpart_id: typeof data.counterpart_id === 'string' ? data.counterpart_id : '',
    transaction_type: txType,
    hours,
    description,
    confirmed_by_parent: Boolean(data.confirmed_by_parent),
    confirmed_by_counterpart: Boolean(data.confirmed_by_counterpart),
    declined: Boolean(data.declined),
    session_date: normalizeTimestamp(data.session_date) ?? new Date().toISOString().slice(0, 10),
    created_at: normalizeTimestamp(data.created_at),
    updated_at: normalizeTimestamp(data.updated_at),
  }
}

export function formatCategoryLabel(category: string): string {
  return TRADE_CATEGORIES.find((c) => c.value === category)?.label ?? category
}

export function formatVenueTypeLabel(type: string): string {
  return VENUE_TYPES.find((t) => t.value === type)?.label ?? type
}

export function formatProviderTypeLabel(type: string): string {
  return PROVIDER_TYPES.find((p) => p.value === type)?.label ?? type
}

export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/directory'): string {
  if (!raw || typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback
  }
  return trimmed
}

export function getTierLabel(tier: UserTier): string {
  if (tier === 'tier3_childcare') return 'Tier 3 — VSC Verified'
  if (tier === 'tier2_poster') return 'Tier 2 — Community Poster'
  return 'Tier 1 — Verified Member'
}
