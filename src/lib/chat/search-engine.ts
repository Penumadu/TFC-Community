import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { db } from '@/lib/firebase/client'
import { offlineDB } from '@/lib/db/offline'
import {
  HALTON_TOWNS,
  TRADE_CATEGORIES,
  formatCategoryLabel,
  formatVenueTypeLabel,
  normalizeProfile,
  normalizeTradesperson,
  normalizeVenue,
  normalizeChildcareProvider,
  type TradespersonWithProfile,
  type Venue,
  type ChildcareProviderWithProfile,
  type ProTip,
  type BusBuddyMatch,
  type TradeCategory,
} from '@/lib/types/domain'

export type ChatScope = 'all' | 'directory' | 'venues' | 'childcare' | 'coop' | 'help'

export interface ChatResultCard {
  id: string
  kind: 'tradesperson' | 'venue' | 'childcare' | 'bus_buddy' | 'pro_tip' | 'page'
  title: string
  subtitle: string
  href: string
  badges: string[]
  meta?: string
  rating?: number
  reviewCount?: number
}

export interface SiteDataIndex {
  tradespeople: TradespersonWithProfile[]
  venues: Venue[]
  childcare: ChildcareProviderWithProfile[]
  proTips: ProTip[]
  busBuddies: BusBuddyMatch[]
  loadedAt: number
  isAuthenticatedData: boolean
}

export interface ChatEngineResponse {
  answer: string
  results: ChatResultCard[]
  suggestions: string[]
  matchedScope: ChatScope
  statsSummary: {
    tradespeople: number
    venues: number
    childcare: number
    busBuddies: number
    proTips: number
  }
}

export interface CompactContextForLLM {
  counts: ChatEngineResponse['statsSummary']
  topMatches: Array<{
    kind: ChatResultCard['kind']
    title: string
    subtitle: string
    href: string
    badges: string[]
    meta?: string
    rating?: number
  }>
  siteFacts: string[]
}

const CACHE_TTL_MS = 2 * 60 * 1000
let cachedIndex: SiteDataIndex | null = null

export function invalidateChatIndex() {
  cachedIndex = null
}

/**
 * Fetches a live, privacy-safe snapshot of all searchable site collections
 * from Firestore (using rules-compliant queries) with Dexie offline fallback.
 */
export async function loadSiteDataIndex(
  isAuthenticated: boolean,
  forceRefresh = false
): Promise<SiteDataIndex> {
  if (
    !forceRefresh &&
    cachedIndex &&
    cachedIndex.isAuthenticatedData === isAuthenticated &&
    Date.now() - cachedIndex.loadedAt < CACHE_TTL_MS
  ) {
    return cachedIndex
  }

  if (!isAuthenticated) {
    const empty: SiteDataIndex = {
      tradespeople: [],
      venues: [],
      childcare: [],
      proTips: [],
      busBuddies: [],
      loadedAt: Date.now(),
      isAuthenticatedData: false,
    }
    cachedIndex = empty
    return empty
  }

  let tradespeople: TradespersonWithProfile[] = []
  let venues: Venue[] = []
  let childcare: ChildcareProviderWithProfile[] = []
  let proTips: ProTip[] = []
  let busBuddies: BusBuddyMatch[] = []

  try {
    const [tradesSnap, venuesSnap, childcareSnap, tipsSnap, busSnap] = await Promise.all([
      getDocs(query(collection(db, 'tradespeople'), where('is_active', '==', true))).catch(() => null),
      getDocs(query(collection(db, 'venues'), where('is_active', '==', true))).catch(() => null),
      getDocs(query(collection(db, 'childcare_providers'), where('is_active', '==', true))).catch(() => null),
      getDocs(query(collection(db, 'pro_tips'), where('is_active', '==', true))).catch(() => null),
      getDocs(query(collection(db, 'bus_buddy_matches'), where('is_active', '==', true))).catch(() => null),
    ])

    const baseTrades = tradesSnap ? tradesSnap.docs.map((d) => normalizeTradesperson(d.id, d.data())) : []
    const baseChildcare = childcareSnap
      ? childcareSnap.docs.map((d) => normalizeChildcareProvider(d.id, d.data()))
      : []

    // Batch-fetch unique profiles referenced by tradespeople & childcare
    const profileIds = Array.from(
      new Set([
        ...baseTrades.map((t) => t.profile_id).filter(Boolean),
        ...baseChildcare.map((c) => c.profile_id).filter(Boolean),
      ])
    )
    const profileMap = new Map<string, ReturnType<typeof normalizeProfile>>()
    await Promise.all(
      profileIds.map(async (uid) => {
        try {
          const pDoc = await getDoc(doc(db, 'profiles', uid))
          if (pDoc.exists()) {
            profileMap.set(uid, normalizeProfile(pDoc.id, pDoc.data()))
          }
        } catch {
          // ignore individual profile failures
        }
      })
    )

    tradespeople = baseTrades.map((item) => {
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

    venues = venuesSnap ? venuesSnap.docs.map((d) => normalizeVenue(d.id, d.data())) : []

    childcare = baseChildcare.map((item) => {
      const p = profileMap.get(item.profile_id)
      return {
        ...item,
        profiles: {
          id: p?.id ?? item.profile_id,
          display_name: p?.display_name ?? 'Childcare Provider',
          location_label: p?.location_label ?? null,
          halton_town: p?.halton_town ?? null,
          avatar_url: p?.avatar_url ?? null,
          availability: p?.availability ?? 'offline',
          vsc_status: p?.vsc_status ?? null,
          tier: p?.tier,
        },
      }
    })

    if (tipsSnap) {
      proTips = tipsSnap.docs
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
    }

    if (busSnap) {
      busBuddies = busSnap.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          parent_a_id: String(data.parent_a_id ?? ''),
          parent_b_id: typeof data.parent_b_id === 'string' ? data.parent_b_id : null,
          parent_name: typeof data.parent_name === 'string' ? data.parent_name : undefined,
          school_board: data.school_board ?? 'HDSB',
          school_name: String(data.school_name ?? ''),
          pickup_zone_label: String(data.pickup_zone_label ?? ''),
          days_matched: Array.isArray(data.days_matched) ? data.days_matched : [],
          notes: typeof data.notes === 'string' ? data.notes : null,
          is_active: data.is_active !== false,
        } as BusBuddyMatch
      })
    }
  } catch (err) {
    console.warn('Chat index Firestore load fell back to offline cache:', err)
    const [cachedTrades, cachedVenues] = await Promise.all([
      offlineDB.tradespeople.toArray().catch(() => []),
      offlineDB.venues.toArray().catch(() => []),
    ])
    tradespeople = cachedTrades.map((c) => ({
      ...c,
      category: c.category as TradeCategory,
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
    venues = cachedVenues.map((v) => ({
      ...v,
      venue_type: v.venue_type as Venue['venue_type'],
      description: null,
      address: '',
      pricing_notes: null,
      hourly_rate: null,
      full_day_rate: null,
      deposit_required: null,
      dedicated_veg_kitchen: false,
      alcohol_allowed: false,
      fire_permit_available: false,
      parking_capacity: null,
      accessibility_compliant: false,
      noise_curfew: null,
      special_rules: null,
      contact_phone: null,
      contact_email: null,
      website_url: null,
      photo_urls: [],
      total_reviews: 0,
      is_active: true,
      submitted_by: null,
      admin_verified: true,
    }))
  }

  const index: SiteDataIndex = {
    tradespeople,
    venues,
    childcare,
    proTips,
    busBuddies,
    loadedAt: Date.now(),
    isAuthenticatedData: true,
  }
  cachedIndex = index
  return index
}

// ---------------------------------------------------------------------------
// Knowledge Base (Site FAQs, Trust Tiers, Navigation & Policies)
// ---------------------------------------------------------------------------
interface KnowledgeEntry {
  id: string
  keywords: string[]
  title: string
  answerEn: string
  answerTe: string
  href: string
  pageLabel: string
}

const SITE_KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: 'circle-of-trust',
    keywords: [
      'circle of trust', 'trust tier', 'tier 1', 'tier 2', 'tier 3', 'vouch', 'vouching',
      'verification', 'verified', 'how to post', 'unlock posting', 'trust', 'నమ్మకం', 'హామీ',
    ],
    title: 'Circle of Trust & Verification Tiers',
    answerEn:
      'TFC Community Portal uses a 3-tier Circle of Trust to keep Halton & GTA Telugu families safe:\n' +
      '• **Tier 1 (Verified Member):** Browse listings and request connections right after signing up.\n' +
      '• **Tier 2 (Community Poster):** Unlocked once 2 established members vouch for you in Profile → Circle of Trust. Lets you post listings and reviews.\n' +
      '• **Tier 3 (VSC Verified):** Requires an admin-approved Vulnerable Sector Check (VSC), required for verified childcare providers.',
    answerTe:
      'TFC కమ్యూనిటీ పోర్టల్ 3-స్థాయిల సర్కిల్ ఆఫ్ ట్రస్ట్‌ను ఉపయోగిస్తుంది:\n' +
      '• **స్థాయి 1 (ధృవీకరించిన సభ్యుడు):** జాబితాలను బ్రౌజ్ చేయవచ్చు.\n' +
      '• **స్థాయి 2 (కమ్యూనిటీ పోస్టర్):** ఇద్దరు సభ్యులు హామీ ఇచ్చిన తర్వాత జాబితాలు పోస్ట్ చేయవచ్చు.\n' +
      '• **స్థాయి 3 (VSC ధృవీకరించబడింది):** పిల్లల సంరక్షణ కోసం అడ్మిన్ ఆమోదించిన VSC అవసరం.',
    href: '/profile',
    pageLabel: 'Open Profile → Circle of Trust',
  },
  {
    id: 'handshake',
    keywords: [
      'handshake', 'contact', 'phone number', 'privacy', 'how to contact', 'reveal contact',
      'connect', 'whatsapp', 'email', 'సంప్రదించండి', 'ప్రైవసీ',
    ],
    title: 'Two-Way Mutual Handshake & Privacy',
    answerEn:
      'Personal phone numbers and emails are never shown publicly. Click **Connect / Request Handshake** on any tradesperson or childcare listing — once both sides accept, your chosen contact details are privately unlocked in **Profile → Connections**.',
    answerTe:
      'వ్యక్తిగత ఫోన్ నంబర్లు ఎప్పుడూ పబ్లిక్‌గా చూపబడవు. ఏదైనా లిస్టింగ్‌లో కనెక్షన్ అభ్యర్థన పంపండి — ఇరు పక్షాలూ అంగీకరించిన తర్వాతే సంప్రదింపు వివరాలు వెల్లడించబడతాయి.',
    href: '/profile',
    pageLabel: 'View My Connections',
  },
  {
    id: 'coop-timebank',
    keywords: [
      'co-op', 'coop', 'time bank', 'time banking', 'babysitting swap', 'hours', 'credit', 'debit',
      'parent coop', 'సహకార', 'టైమ్ బ్యాంక్',
    ],
    title: 'Parent Co-op Time Banking',
    answerEn:
      'Parent Co-op lets verified families trade babysitting hours with zero money exchanged. When you watch another family’s kids you earn **+hours**; when they watch yours you spend **-hours**. Both parents confirm each entry on the **Parent Co-op** page.',
    answerTe:
      'పేరెంట్ కో-ఆప్ ద్వారా కుటుంబాలు డబ్బు లేకుండా బేబీసిటింగ్ గంటలను పంచుకోవచ్చు. ఇరువురు తల్లిదండ్రులు నిర్ధారించిన తర్వాత గంటలు మీ ఖాతాలో జమ అవుతాయి.',
    href: '/coop',
    pageLabel: 'Open Parent Co-op',
  },
  {
    id: 'bus-buddy',
    keywords: [
      'bus buddy', 'school bus', 'school run', 'hdsb', 'hdcsb', 'carpool', 'pickup', 'drop off',
      'స్కూల్ బస్',
    ],
    title: 'School Bus Buddy (HDSB & HDCSB)',
    answerEn:
      'School Bus Buddy helps Halton parents find trusted neighbors at the same HDSB or HDCSB school for shared pickup/drop-off coverage. Go to **Parent Co-op → School Bus Buddy** to browse or post your school and pickup zone.',
    answerTe:
      'స్కూల్ బస్ బడ్డీ ద్వారా మీ HDSB లేదా HDCSB పాఠశాల సమీపంలోని తల్లిదండ్రులతో స్కూల్ పికప్/డ్రాప్ పంచుకోవచ్చు.',
    href: '/coop',
    pageLabel: 'Open School Bus Buddy',
  },
  {
    id: 'list-new',
    keywords: [
      'list my service', 'add tradesperson', 'submit venue', 'add venue', 'add childcare',
      'become provider', 'register business', 'how to add', 'new listing', 'జాబితా',
    ],
    title: 'Adding a Tradesperson, Venue, or Childcare Listing',
    answerEn:
      'You can contribute directly to the community directory:\n' +
      '• **List a Tradesperson / Service:** Go to **Directory → List a Service** (`/directory/new`).\n' +
      '• **Submit an Event Venue:** Go to **Venues → Submit Venue** (`/venues/new`) — admins review and verify new venues.\n' +
      '• **Register as a Childcare Provider:** Go to **Childcare → Register as Provider** (`/childcare/new`).',
    answerTe:
      'మీరు నేరుగా కొత్త జాబితాలను జోడించవచ్చు: డైరెక్టరీ (`/directory/new`), వేదికలు (`/venues/new`), లేదా పిల్లల సంరక్షణ (`/childcare/new`).',
    href: '/directory/new',
    pageLabel: 'List a Service',
  },
  {
    id: 'language-bookmarks',
    keywords: [
      'telugu', 'language', 'switch language', 'bookmark', 'saved', 'offline', 'pwa', 'install app',
      'తెలుగు', 'భాష', 'సేవ్',
    ],
    title: 'Bilingual English/Telugu, Bookmarks & Offline PWA',
    answerEn:
      '• **English ↔ Telugu:** Click the **తె / EN** globe button in the top navigation bar at any time.\n' +
      '• **Saved Bookmarks:** Click **Save** on any listing detail page; view all saved items under **Profile → Saved Bookmarks**.\n' +
      '• **Offline Support:** TFC Portal caches your recently viewed directory and venue listings automatically for offline access.',
    answerTe:
      '• **భాష మార్చండి:** పై బార్‌లోని **తె / EN** బటన్ నొక్కండి.\n' +
      '• **సేవ్ చేసినవి:** ఏదైనా లిస్టింగ్‌ను సేవ్ చేసి ప్రొఫైల్‌లో చూడండి.',
    href: '/profile',
    pageLabel: 'Open Profile & Bookmarks',
  },
]

// ---------------------------------------------------------------------------
// Natural-Language Query Synonyms & Parsers
// ---------------------------------------------------------------------------
const TRADE_SYNONYMS: Record<TradeCategory, string[]> = {
  plumber: ['plumber', 'plumbing', 'pipe', 'leak', 'drain', 'faucet', 'toilet', 'water heater', 'sump pump', 'ప్లంబర్'],
  electrician: ['electrician', 'electrical', 'wiring', 'breaker', 'panel', 'outlet', 'pot light', 'ev charger', 'ఎలక్ట్రీషియన్'],
  hvac: ['hvac', 'furnace', 'air conditioner', 'ac repair', 'heating', 'cooling', 'duct', 'thermostat', 'heat pump'],
  carpenter: ['carpenter', 'carpentry', 'woodwork', 'deck', 'cabinet', 'trim', 'framing'],
  painter: ['painter', 'painting', 'paint', 'drywall', 'staining'],
  landscaper: ['landscaper', 'landscaping', 'lawn', 'garden', 'snow removal', 'interlock', 'fence', 'tree'],
  cleaner: ['cleaner', 'cleaning', 'house cleaning', 'maid', 'deep clean', 'carpet clean'],
  mover: ['mover', 'movers', 'moving', 'relocation', 'truck', 'packing'],
  handyman: ['handyman', 'general repair', 'odd jobs', 'mount tv', 'assembly', 'fix'],
  appliance_repair: ['appliance', 'washer', 'dryer', 'fridge', 'refrigerator', 'dishwasher', 'oven', 'stove'],
  locksmith: ['locksmith', 'lock', 'key', 'deadbolt', 'locked out'],
  pest_control: ['pest', 'exterminator', 'mice', 'ants', 'wasps', 'termites', 'wildlife'],
  roofing: ['roof', 'roofing', 'roofer', 'shingle', 'gutter', 'eavestrough'],
  flooring: ['floor', 'flooring', 'hardwood', 'laminate', 'vinyl', 'tile', 'carpet'],
  home_inspector: ['home inspector', 'home inspection', 'house inspection', 'property inspection', 'inspector', 'హోమ్ ఇన్స్పెక్టర్'],
  mortgage_agent: ['mortgage', 'mortgage agent', 'mortgage broker', 'home loan', 'refinance', 'pre-approval', 'lender', 'మార్ట్‌గేజ్'],
  other: ['other trade'],
}

const CITY_ALIASES: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Milton', aliases: ['milton', 'మిల్టన్'] },
  { canonical: 'Oakville', aliases: ['oakville', 'ఓక్‌విల్'] },
  { canonical: 'Burlington', aliases: ['burlington', 'బర్లింగ్టన్'] },
  { canonical: 'Halton Hills', aliases: ['halton hills', 'georgetown', 'acton'] },
  { canonical: 'Mississauga', aliases: ['mississauga', 'మిస్సిసాగా'] },
  { canonical: 'Brampton', aliases: ['brampton', 'బ్రాంప్టన్'] },
  { canonical: 'Toronto', aliases: ['toronto', 'gta'] },
]

interface ParsedQuery {
  raw: string
  lower: string
  tokens: string[]
  detectedTrade: TradeCategory | null
  detectedTown: string | null
  wantsTelugu: boolean
  wantsEmergency: boolean
  wantsVouched: boolean
  wantsVeg: boolean
  wantsCatering: boolean
  wantsPeanutFree: boolean
  wantsVsc: boolean
  wantsCpr: boolean
  wantsVolunteer: boolean
  maxPrice: number | null
  minCapacity: number | null
  isCountQuestion: boolean
  isTipsQuestion: boolean
  inferredScope: ChatScope
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'in', 'on', 'at', 'for', 'of', 'to', 'is', 'are', 'was', 'were',
  'find', 'search', 'show', 'list', 'get', 'give', 'me', 'all', 'any', 'best', 'top',
  'good', 'near', 'around', 'with', 'who', 'what', 'where', 'how', 'can', 'do', 'does',
  'i', 'we', 'my', 'our', 'you', 'please', 'need', 'looking', 'want', 'some', 'there',
])

function parseQuery(input: string, forcedScope: ChatScope): ParsedQuery {
  const raw = input.trim()
  const lower = raw.toLowerCase()
  const tokens = lower
    .replace(/[^\p{L}\p{N}\s$+-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))

  let detectedTrade: TradeCategory | null = null
  for (const [cat, syns] of Object.entries(TRADE_SYNONYMS) as [TradeCategory, string[]][]) {
    if (syns.some((s) => lower.includes(s))) {
      detectedTrade = cat
      break
    }
  }

  let detectedTown: string | null = null
  for (const entry of CITY_ALIASES) {
    if (entry.aliases.some((a) => lower.includes(a))) {
      detectedTown = entry.canonical
      break
    }
  }

  const wantsTelugu = /\b(telugu|తెలుగు)\b/i.test(lower) || lower.includes('తెలుగు')
  const wantsEmergency = /\b(emergency|24\/7|24x7|urgent|tonight|now|immediate)\b/i.test(lower)
  const wantsVouched = /\b(vouched|trusted|verified|recommended)\b/i.test(lower)
  const wantsVeg = /\b(veg|vegetarian|pure veg|sattvic|शाकाहारी|శాకాహార)\b/i.test(lower)
  const wantsCatering = /\b(catering|external catering|outside food|bring food)\b/i.test(lower)
  const wantsPeanutFree = /\b(peanut|nut[- ]?free|allergy)\b/i.test(lower)
  const wantsVsc = /\b(vsc|vulnerable sector|police check|background check)\b/i.test(lower)
  const wantsCpr = /\b(cpr|first aid)\b/i.test(lower)
  const wantsVolunteer = /\b(volunteer|free)\b/i.test(lower)

  let maxPrice: number | null = null
  const priceMatch = lower.match(/(?:under|below|less than|max|<=?)\s*\$?\s*(\d{2,4})/)
  if (priceMatch) maxPrice = Number(priceMatch[1])

  let minCapacity: number | null = null
  const capMatch = lower.match(/(?:for|capacity|guests?|people|seats?|over|at least)\s*(\d{2,4})/)
  if (capMatch) minCapacity = Number(capMatch[1])

  const isCountQuestion = /\b(how many|count|total|number of|stats|statistics|overview)\b/i.test(lower)
  const isTipsQuestion = /\b(tip|tips|average rate|market rate|cost|price|how much|bargain|interview question)\b/i.test(lower)

  let inferredScope: ChatScope = forcedScope
  if (forcedScope === 'all') {
    const mentionsVenue = /\b(venue|venues|hall|halls|auditorium|banquet|temple|pavilion|party|wedding|event|function|capacity|catering)\b/i.test(lower)
    const mentionsChildcare = /\b(childcare|babysit|babysitter|nanny|auntie|daycare|kids?|toddler|infant|vsc|peanut)\b/i.test(lower)
    const mentionsCoop = /\b(co-?op|time bank|bus buddy|school bus|hdsb|hdcsb|carpool)\b/i.test(lower)
    const mentionsTrades =
      Boolean(detectedTrade) ||
      /\b(trade|tradesperson|tradespeople|contractor|service|directory|repair|technician)\b/i.test(lower)
    const mentionsHelp =
      /\b(how does|how do i|what is|circle of trust|tier|vouch|handshake|privacy|bookmark|offline|switch language|help)\b/i.test(lower)

    const hits = [
      mentionsTrades && 'directory',
      mentionsVenue && 'venues',
      mentionsChildcare && 'childcare',
      mentionsCoop && 'coop',
      mentionsHelp && 'help',
    ].filter(Boolean) as ChatScope[]

    if (hits.length === 1) {
      inferredScope = hits[0]
    } else if (hits.length > 1) {
      inferredScope = 'all'
    }
  }

  return {
    raw,
    lower,
    tokens,
    detectedTrade,
    detectedTown,
    wantsTelugu,
    wantsEmergency,
    wantsVouched,
    wantsVeg,
    wantsCatering,
    wantsPeanutFree,
    wantsVsc,
    wantsCpr,
    wantsVolunteer,
    maxPrice,
    minCapacity,
    isCountQuestion,
    isTipsQuestion,
    inferredScope,
  }
}

function formatChildcareTypeLabel(type: string): string {
  const map: Record<string, string> = {
    babysitter: 'Babysitter',
    nanny: 'Nanny',
    auntie: 'Telugu Auntie',
    student: 'Student Sitter',
    co_op_parent: 'Co-op Parent',
  }
  return map[type] ?? type.replace(/_/g, ' ')
}

function scoreTextMatch(haystack: string, tokens: string[], rawLower: string): number {
  let score = 0
  if (rawLower.length > 2 && haystack.includes(rawLower)) score += 6
  for (const tok of tokens) {
    if (haystack.includes(tok)) score += 2
  }
  return score
}

/**
 * Executes an intelligent search & Q&A pass across all loaded site data
 * and the built-in site knowledge base.
 */
export function runLocalSiteSearch(
  userMessage: string,
  index: SiteDataIndex,
  scope: ChatScope = 'all',
  locale: 'en' | 'te' = 'en'
): { response: ChatEngineResponse; llmContext: CompactContextForLLM } {
  const parsed = parseQuery(userMessage, scope)
  const isTelugu = locale === 'te' || /[\u0C00-\u0C7F]/.test(userMessage)

  const statsSummary = {
    tradespeople: index.tradespeople.length,
    venues: index.venues.length,
    childcare: index.childcare.length,
    busBuddies: index.busBuddies.length,
    proTips: index.proTips.length,
  }

  // 1. Check Site Knowledge Base (FAQs & How-to)
  const matchedFaqs = SITE_KNOWLEDGE.map((entry) => {
    const score = entry.keywords.reduce(
      (acc, kw) => (parsed.lower.includes(kw) ? acc + (kw.includes(' ') ? 5 : 2) : acc),
      0
    )
    return { entry, score }
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)

  // If user explicitly asked a site help / FAQ question and didn't ask for a specific listing
  if (
    (parsed.inferredScope === 'help' || (matchedFaqs.length > 0 && matchedFaqs[0].score >= 4 && !parsed.detectedTrade && !parsed.detectedTown)) &&
    matchedFaqs.length > 0
  ) {
    const topFaq = matchedFaqs[0].entry
    const cards: ChatResultCard[] = matchedFaqs.slice(0, 2).map(({ entry }) => ({
      id: `faq-${entry.id}`,
      kind: 'page',
      title: entry.title,
      subtitle: entry.pageLabel,
      href: entry.href,
      badges: ['Site Guide'],
    }))

    return {
      response: {
        answer: isTelugu ? topFaq.answerTe : topFaq.answerEn,
        results: cards,
        suggestions: [
          'Find Telugu-speaking plumbers',
          'Show vegetarian-friendly venues',
          'VSC-verified childcare providers',
          'How many listings are on TFC?',
        ],
        matchedScope: 'help',
        statsSummary,
      },
      llmContext: {
        counts: statsSummary,
        topMatches: cards,
        siteFacts: matchedFaqs.slice(0, 3).map((m) => `${m.entry.title}: ${m.entry.answerEn}`),
      },
    }
  }

  // 2. If user is not signed in, explain what's available and offer site help
  if (!index.isAuthenticatedData) {
    const tradeList = TRADE_CATEGORIES.slice(0, 8).map((c) => c.label).join(', ')
    const answer = isTelugu
      ? 'ప్రస్తుతం మీరు సైన్ ఇన్ చేయలేదు. లైవ్ డైరెక్టరీ, వేదికలు, మరియు పిల్లల సంరక్షణ జాబితాలను శోధించడానికి దయచేసి సైన్ ఇన్ చేయండి. సైట్ ఫీచర్లు లేదా సర్కిల్ ఆఫ్ ట్రస్ట్ గురించి ఏదైనా అడగవచ్చు!'
      : `You're browsing as a guest right now. Sign in to search live member-only listings across **Tradespeople** (${tradeList}, Home Inspector, Mortgage Agent & more), **Event Venues**, **Childcare Providers**, and **Parent Co-op** in ${HALTON_TOWNS.slice(0, 4).join(', ')} & GTA.\n\nYou can still ask me how Circle of Trust, VSC verification, or Mutual Handshake work!`

    const cards: ChatResultCard[] = [
      {
        id: 'login-cta',
        kind: 'page',
        title: 'Sign In to Search Live Data',
        subtitle: 'Unlock Tradespeople, Venues, Childcare & Co-op',
        href: '/login',
        badges: ['Member Access'],
      },
    ]

    return {
      response: {
        answer,
        results: cards,
        suggestions: [
          'How does Circle of Trust work?',
          'How does Mutual Handshake protect privacy?',
          'What is Parent Co-op Time Banking?',
        ],
        matchedScope: 'help',
        statsSummary,
      },
      llmContext: {
        counts: statsSummary,
        topMatches: cards,
        siteFacts: SITE_KNOWLEDGE.map((k) => `${k.title}: ${k.answerEn}`),
      },
    }
  }

  // 3. Score Tradespeople
  const searchTrades = parsed.inferredScope === 'all' || parsed.inferredScope === 'directory'
  const scoredTrades = searchTrades
    ? index.tradespeople
        .map((item) => {
          let score = 0
          const catLabel = formatCategoryLabel(item.category).toLowerCase()
          const haystack = [
            item.business_name,
            item.profiles.display_name,
            item.description,
            catLabel,
            item.category,
            item.profiles.halton_town,
            item.profiles.location_label,
            ...item.service_area,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (parsed.detectedTrade) {
            if (item.category === parsed.detectedTrade) score += 15
            else return { item, score: 0 }
          }

          if (parsed.detectedTown) {
            const townLower = parsed.detectedTown.toLowerCase()
            const matchesTown =
              item.profiles.halton_town?.toLowerCase() === townLower ||
              item.service_area.some((a) => a.toLowerCase().includes(townLower)) ||
              item.profiles.location_label?.toLowerCase().includes(townLower)
            if (matchesTown) score += 8
            else if (parsed.inferredScope === 'directory') score -= 4
          }

          if (parsed.wantsTelugu) {
            if (item.speaks_telugu) score += 6
            else return { item, score: 0 }
          }
          if (parsed.wantsEmergency) {
            if (item.emergency_24_7) score += 6
            else return { item, score: 0 }
          }
          if (parsed.wantsVouched) {
            if (item.community_vouched) score += 5
            else return { item, score: 0 }
          }
          if (parsed.maxPrice !== null) {
            const rate = item.hourly_rate ?? item.diagnostic_fee
            if (rate !== null && rate <= parsed.maxPrice) score += 5
            else if (rate !== null && rate > parsed.maxPrice) return { item, score: 0 }
          }

          score += scoreTextMatch(haystack, parsed.tokens, parsed.lower)
          if (score > 0 || (parsed.inferredScope === 'directory' && !parsed.detectedTrade && parsed.tokens.length <= 2)) {
            score += Math.min(item.avg_rating, 5) * 0.6 + Math.min(item.total_reviews, 10) * 0.1
          }
          return { item, score }
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
    : []

  // 4. Score Venues
  const searchVenues = parsed.inferredScope === 'all' || parsed.inferredScope === 'venues'
  const scoredVenues = searchVenues
    ? index.venues
        .map((v) => {
          let score = 0
          const typeLabel = formatVenueTypeLabel(v.venue_type).toLowerCase()
          const haystack = [
            v.name,
            typeLabel,
            v.description,
            v.city,
            v.address,
            v.pricing_notes,
            v.special_rules,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (parsed.detectedTown) {
            if (v.city.toLowerCase().includes(parsed.detectedTown.toLowerCase())) score += 8
            else if (parsed.inferredScope === 'venues') score -= 4
          }
          if (parsed.wantsVeg) {
            if (v.vegetarian_kitchen || v.dedicated_veg_kitchen) score += 8
            else return { item: v, score: 0 }
          }
          if (parsed.wantsCatering) {
            if (v.external_catering_allowed) score += 7
            else return { item: v, score: 0 }
          }
          if (parsed.minCapacity !== null) {
            if (v.max_capacity !== null && v.max_capacity >= parsed.minCapacity) score += 7
            else if (v.max_capacity !== null) return { item: v, score: 0 }
          }
          if (parsed.maxPrice !== null) {
            const rate = v.hourly_rate ?? v.full_day_rate
            if (rate !== null && rate <= parsed.maxPrice) score += 5
            else if (rate !== null && rate > parsed.maxPrice) return { item: v, score: 0 }
          }

          score += scoreTextMatch(haystack, parsed.tokens, parsed.lower)
          if (score > 0 || (parsed.inferredScope === 'venues' && parsed.tokens.length <= 2)) {
            score += Math.min(v.avg_rating, 5) * 0.5 + (v.admin_verified ? 1 : 0)
          }
          return { item: v, score }
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
    : []

  // 5. Score Childcare
  const searchChildcare = parsed.inferredScope === 'all' || parsed.inferredScope === 'childcare'
  const scoredChildcare = searchChildcare
    ? index.childcare
        .map((c) => {
          let score = 0
          const typeLabel = formatChildcareTypeLabel(c.provider_type).toLowerCase()
          const haystack = [
            c.profiles.display_name,
            typeLabel,
            c.description,
            c.profiles.halton_town,
            c.profiles.location_label,
            ...c.languages_spoken,
            ...c.age_groups_served,
            c.other_dietary_notes,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()

          if (parsed.detectedTown) {
            if (c.profiles.halton_town?.toLowerCase().includes(parsed.detectedTown.toLowerCase())) score += 8
            else if (parsed.inferredScope === 'childcare') score -= 4
          }
          if (parsed.wantsTelugu) {
            if (c.languages_spoken.some((l) => l.toLowerCase().includes('telugu'))) score += 7
            else return { item: c, score: 0 }
          }
          if (parsed.wantsVeg) {
            if (c.pure_vegetarian) score += 7
            else return { item: c, score: 0 }
          }
          if (parsed.wantsPeanutFree) {
            if (c.peanut_free) score += 7
            else return { item: c, score: 0 }
          }
          if (parsed.wantsVsc) {
            if (c.vsc_verified) score += 8
            else return { item: c, score: 0 }
          }
          if (parsed.wantsCpr) {
            if (c.cpr_certified || c.first_aid_certified) score += 6
            else return { item: c, score: 0 }
          }
          if (parsed.wantsVolunteer) {
            if (c.is_volunteer) score += 7
            else return { item: c, score: 0 }
          }
          if (parsed.wantsEmergency) {
            if (c.emergency_available) score += 6
            else return { item: c, score: 0 }
          }
          if (parsed.maxPrice !== null && c.hourly_rate !== null) {
            if (c.hourly_rate <= parsed.maxPrice) score += 5
            else return { item: c, score: 0 }
          }

          score += scoreTextMatch(haystack, parsed.tokens, parsed.lower)
          if (score > 0 || (parsed.inferredScope === 'childcare' && parsed.tokens.length <= 2)) {
            score += Math.min(c.avg_rating, 5) * 0.5 + (c.vsc_verified ? 1.5 : 0)
          }
          return { item: c, score }
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
    : []

  // 6. Score Bus Buddies & Pro Tips
  const searchCoop = parsed.inferredScope === 'all' || parsed.inferredScope === 'coop'
  const scoredBus = searchCoop
    ? index.busBuddies
        .map((b) => {
          const haystack = [b.school_name, b.school_board, b.pickup_zone_label, b.notes, b.parent_name]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          let score = scoreTextMatch(haystack, parsed.tokens, parsed.lower)
          if (parsed.inferredScope === 'coop' && score === 0) score = 1
          return { item: b, score }
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
    : []

  const scoredTips =
    parsed.isTipsQuestion || parsed.detectedTrade
      ? index.proTips
          .map((tip) => {
            let score = 0
            if (parsed.detectedTrade && tip.category === parsed.detectedTrade) score += 10
            const haystack = [tip.title_en, tip.body_en, tip.category].join(' ').toLowerCase()
            score += scoreTextMatch(haystack, parsed.tokens, parsed.lower)
            return { item: tip, score }
          })
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
      : []

  // 7. Count / Overview Queries
  if (parsed.isCountQuestion && !parsed.detectedTrade && !parsed.detectedTown) {
    const teluguTrades = index.tradespeople.filter((t) => t.speaks_telugu).length
    const emergencyTrades = index.tradespeople.filter((t) => t.emergency_24_7).length
    const vegVenues = index.venues.filter((v) => v.vegetarian_kitchen || v.dedicated_veg_kitchen).length
    const vscChildcare = index.childcare.filter((c) => c.vsc_verified).length

    const answer = isTelugu
      ? `ప్రస్తుతం TFC కమ్యూనిటీ పోర్టల్‌లో ఉన్న లైవ్ డేటా:\n• **నిపుణులు (Tradespeople):** ${statsSummary.tradespeople} (${teluguTrades} తెలుగు మాట్లాడేవారు, ${emergencyTrades} 24/7 అత్యవసర)\n• **వేదికలు (Venues):** ${statsSummary.venues} (${vegVenues} శాకాహార వంటగది)\n• **పిల్లల సంరక్షణ (Childcare):** ${statsSummary.childcare} (${vscChildcare} VSC ధృవీకరించబడింది)\n• **స్కూల్ బస్ బడ్డీ:** ${statsSummary.busBuddies} · **ప్రో-టిప్స్:** ${statsSummary.proTips}`
      : `Here's the live snapshot of TFC Community Portal right now:\n` +
        `• **Tradespeople:** ${statsSummary.tradespeople} active (${teluguTrades} Telugu-speaking, ${emergencyTrades} 24/7 emergency)\n` +
        `• **Event Venues:** ${statsSummary.venues} active (${vegVenues} vegetarian kitchen friendly)\n` +
        `• **Childcare Providers:** ${statsSummary.childcare} active (${vscChildcare} VSC verified)\n` +
        `• **School Bus Buddy:** ${statsSummary.busBuddies} active · **Pro-Tips:** ${statsSummary.proTips}`

    const cards: ChatResultCard[] = [
      {
        id: 'nav-dir',
        kind: 'page',
        title: `Tradespeople Directory (${statsSummary.tradespeople})`,
        subtitle: 'Browse plumbers, electricians, home inspectors, mortgage agents & more',
        href: '/directory',
        badges: ['Directory'],
      },
      {
        id: 'nav-venues',
        kind: 'page',
        title: `Event Venues (${statsSummary.venues})`,
        subtitle: 'Community halls, banquet halls & temple halls',
        href: '/venues',
        badges: ['Venues'],
      },
      {
        id: 'nav-childcare',
        kind: 'page',
        title: `Childcare Providers (${statsSummary.childcare})`,
        subtitle: 'VSC-verified sitters, nannies & aunties',
        href: '/childcare',
        badges: ['Childcare'],
      },
    ]

    return {
      response: {
        answer,
        results: cards,
        suggestions: [
          'Show top-rated tradespeople',
          'Find venues with vegetarian kitchen',
          'Find Telugu-speaking childcare',
          'Show Home Inspectors & Mortgage Agents',
        ],
        matchedScope: 'all',
        statsSummary,
      },
      llmContext: {
        counts: statsSummary,
        topMatches: cards,
        siteFacts: [answer],
      },
    }
  }

  // 8. Build Result Cards
  const results: ChatResultCard[] = []

  for (const { item } of scoredTrades.slice(0, 5)) {
    const badges: string[] = [formatCategoryLabel(item.category)]
    if (item.speaks_telugu) badges.push('Telugu')
    if (item.emergency_24_7) badges.push('24/7')
    if (item.community_vouched) badges.push('Vouched')
    const town = item.profiles.halton_town || item.service_area[0] || 'Halton / GTA'
    const rate = item.hourly_rate
      ? `$${item.hourly_rate}/hr`
      : item.diagnostic_fee
        ? `$${item.diagnostic_fee} diag`
        : 'Quote'
    results.push({
      id: `trade-${item.id}`,
      kind: 'tradesperson',
      title: item.business_name || item.profiles.display_name,
      subtitle: `${formatCategoryLabel(item.category)} · ${town}`,
      href: `/directory/${item.id}`,
      badges,
      meta: rate,
      rating: item.avg_rating,
      reviewCount: item.total_reviews,
    })
  }

  for (const { item } of scoredVenues.slice(0, 4)) {
    const badges: string[] = [formatVenueTypeLabel(item.venue_type)]
    if (item.vegetarian_kitchen || item.dedicated_veg_kitchen) badges.push('Veg Kitchen')
    if (item.external_catering_allowed) badges.push('Ext. Catering')
    if (item.admin_verified) badges.push('Verified')
    const metaParts: string[] = []
    if (item.max_capacity) metaParts.push(`${item.max_capacity} cap`)
    if (item.hourly_rate) metaParts.push(`$${item.hourly_rate}/hr`)
    else if (item.full_day_rate) metaParts.push(`$${item.full_day_rate}/day`)
    results.push({
      id: `venue-${item.id}`,
      kind: 'venue',
      title: item.name,
      subtitle: `${item.city} · ${formatVenueTypeLabel(item.venue_type)}`,
      href: `/venues/${item.id}`,
      badges,
      meta: metaParts.join(' · ') || undefined,
      rating: item.avg_rating,
      reviewCount: item.total_reviews,
    })
  }

  for (const { item } of scoredChildcare.slice(0, 4)) {
    const badges: string[] = [formatChildcareTypeLabel(item.provider_type)]
    if (item.vsc_verified) badges.push('VSC Verified')
    if (item.pure_vegetarian) badges.push('Pure Veg')
    if (item.peanut_free) badges.push('Peanut-Free')
    if (item.languages_spoken.some((l) => l.toLowerCase().includes('telugu'))) badges.push('Telugu')
    results.push({
      id: `childcare-${item.id}`,
      kind: 'childcare',
      title: item.profiles.display_name,
      subtitle: `${formatChildcareTypeLabel(item.provider_type)} · ${item.profiles.halton_town || 'Halton'}`,
      href: `/childcare/${item.id}`,
      badges,
      meta: item.is_volunteer ? 'Volunteer' : item.hourly_rate ? `$${item.hourly_rate}/hr` : 'Contact',
      rating: item.avg_rating,
      reviewCount: item.total_reviews,
    })
  }

  for (const { item } of scoredBus.slice(0, 2)) {
    results.push({
      id: `bus-${item.id}`,
      kind: 'bus_buddy',
      title: item.school_name,
      subtitle: `${item.school_board} · ${item.pickup_zone_label}`,
      href: '/coop',
      badges: ['Bus Buddy', item.school_board],
      meta: item.days_matched.join(', ') || undefined,
    })
  }

  for (const { item } of scoredTips.slice(0, 2)) {
    const title = isTelugu && item.title_te ? item.title_te : item.title_en
    results.push({
      id: `tip-${item.id}`,
      kind: 'pro_tip',
      title,
      subtitle: `${formatCategoryLabel(item.category)} Pro-Tip`,
      href: `/directory?category=${item.category}`,
      badges: ['Pro-Tip', formatCategoryLabel(item.category)],
      meta: item.gta_avg_rate ? `~$${item.gta_avg_rate} GTA avg` : undefined,
    })
  }

  // 9. Craft Natural-Language Summary Answer
  const totalMatches =
    scoredTrades.length + scoredVenues.length + scoredChildcare.length + scoredBus.length + scoredTips.length

  let answer = ''
  const suggestions: string[] = []

  if (totalMatches > 0) {
    const parts: string[] = []
    if (scoredTrades.length > 0) {
      const catText = parsed.detectedTrade ? formatCategoryLabel(parsed.detectedTrade) : 'tradesperson'
      parts.push(`**${scoredTrades.length}** ${catText} match${scoredTrades.length === 1 ? '' : 'es'}`)
    }
    if (scoredVenues.length > 0) {
      parts.push(`**${scoredVenues.length}** venue${scoredVenues.length === 1 ? '' : 's'}`)
    }
    if (scoredChildcare.length > 0) {
      parts.push(`**${scoredChildcare.length}** childcare provider${scoredChildcare.length === 1 ? '' : 's'}`)
    }
    if (scoredBus.length > 0) {
      parts.push(`**${scoredBus.length}** bus buddy listing${scoredBus.length === 1 ? '' : 's'}`)
    }
    if (scoredTips.length > 0) {
      parts.push(`**${scoredTips.length}** GTA pro-tip${scoredTips.length === 1 ? '' : 's'}`)
    }

    const filterNote: string[] = []
    if (parsed.detectedTown) filterNote.push(`in **${parsed.detectedTown}**`)
    if (parsed.wantsTelugu) filterNote.push('Telugu-speaking')
    if (parsed.wantsEmergency) filterNote.push('24/7 emergency')
    if (parsed.wantsVeg) filterNote.push('vegetarian-friendly')
    if (parsed.wantsVsc) filterNote.push('VSC-verified')

    const filterStr = filterNote.length > 0 ? ` (${filterNote.join(', ')})` : ''
    answer = isTelugu
      ? `మీ శోధన కోసం ${parts.join(', ')} కనుగొనబడ్డాయి${filterStr}. పూర్తి వివరాల కోసం క్రింది కార్డులపై క్లిక్ చేయండి:`
      : `I found ${parts.join(', ')}${filterStr}. Click any card below to view full details, reviews, or request a private handshake:`

    if (scoredTips.length > 0 && parsed.isTipsQuestion) {
      const tip = scoredTips[0].item
      const tipBody = isTelugu && tip.body_te ? tip.body_te : tip.body_en
      answer += `\n\n💡 **${isTelugu && tip.title_te ? tip.title_te : tip.title_en}:** ${tipBody.slice(0, 260)}${tipBody.length > 260 ? '…' : ''}`
    }

    // Contextual follow-up suggestions
    if (!parsed.wantsTelugu && scoredTrades.length > 0) suggestions.push(`Telugu-speaking ${parsed.detectedTrade ? formatCategoryLabel(parsed.detectedTrade) : 'tradespeople'}`)
    if (!parsed.wantsEmergency && scoredTrades.length > 0) suggestions.push('24/7 emergency tradespeople')
    if (!parsed.detectedTown) suggestions.push('Filter to Oakville or Milton')
    if (scoredVenues.length > 0 && !parsed.wantsVeg) suggestions.push('Venues with vegetarian kitchen')
    if (suggestions.length < 3) suggestions.push('How many listings are on TFC?')
  } else {
    // No direct data matches — check if there's a partial FAQ match or give helpful guidance
    if (matchedFaqs.length > 0) {
      const faq = matchedFaqs[0].entry
      answer = isTelugu ? faq.answerTe : faq.answerEn
      results.push({
        id: `faq-${faq.id}`,
        kind: 'page',
        title: faq.title,
        subtitle: faq.pageLabel,
        href: faq.href,
        badges: ['Site Guide'],
      })
    } else {
      const filterDesc = [
        parsed.detectedTrade && formatCategoryLabel(parsed.detectedTrade),
        parsed.detectedTown && `in ${parsed.detectedTown}`,
        parsed.wantsTelugu && 'Telugu-speaking',
        parsed.wantsEmergency && '24/7 emergency',
        parsed.wantsVeg && 'vegetarian',
        parsed.wantsVsc && 'VSC-verified',
      ]
        .filter(Boolean)
        .join(' ')

      answer = isTelugu
        ? `"${userMessage}" కోసం ప్రస్తుతం సరిపోయే జాబితాలు కనబడలేదు. వేరే కీవర్డ్ ప్రయత్నించండి లేదా కొత్త జాబితాను జోడించండి.`
        : `I didn't find any active listings matching ${filterDesc ? `**${filterDesc}**` : `"${userMessage}"`} right now.\n\n` +
          `Currently the portal has **${statsSummary.tradespeople}** tradespeople, **${statsSummary.venues}** venues, and **${statsSummary.childcare}** childcare providers. You can broaden your search or add a new listing to help the community!`

      if (parsed.detectedTrade || parsed.inferredScope === 'directory') {
        results.push({
          id: 'add-trade-cta',
          kind: 'page',
          title: `List a ${parsed.detectedTrade ? formatCategoryLabel(parsed.detectedTrade) : 'Tradesperson'}`,
          subtitle: 'Know someone reliable? Add them to the TFC Directory',
          href: '/directory/new',
          badges: ['Contribute'],
        })
      }
      if (parsed.inferredScope === 'venues') {
        results.push({
          id: 'add-venue-cta',
          kind: 'page',
          title: 'Submit an Event Venue',
          subtitle: 'Share a hall or venue with Halton & GTA families',
          href: '/venues/new',
          badges: ['Contribute'],
        })
      }
    }

    suggestions.push(
      'How many listings are on TFC?',
      'Show all active tradespeople',
      'Show all event venues',
      'How does Circle of Trust work?'
    )
  }

  return {
    response: {
      answer,
      results: results.slice(0, 8),
      suggestions: suggestions.slice(0, 4),
      matchedScope: parsed.inferredScope,
      statsSummary,
    },
    llmContext: {
      counts: statsSummary,
      topMatches: results.slice(0, 8).map((r) => ({
        kind: r.kind,
        title: r.title,
        subtitle: r.subtitle,
        href: r.href,
        badges: r.badges,
        meta: r.meta,
        rating: r.rating,
      })),
      siteFacts: matchedFaqs.slice(0, 2).map((m) => `${m.entry.title}: ${m.entry.answerEn}`),
    },
  }
}
