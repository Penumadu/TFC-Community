import { initializeApp } from 'firebase/app'
import { getFirestore, doc, setDoc } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
}

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('Missing NEXT_PUBLIC_FIREBASE_API_KEY or NEXT_PUBLIC_FIREBASE_PROJECT_ID in environment.')
  process.exit(1)
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)
const now = new Date().toISOString()

async function seed() {
  console.log('Seeding profiles...')
  await setDoc(doc(db, 'profiles', 'mock-user-1'), {
    display_name: 'Srini Master',
    phone_verified: true,
    tier: 'tier3_childcare',
    languages: ['Telugu', 'English'],
    halton_town: 'Milton',
    location_label: 'Near Louis St. Laurent & Thompson Rd, Milton',
    vsc_status: 'approved',
    availability: 'available',
    bio: 'Community volunteer and coordinator in Milton.',
    is_admin: true,
    is_suspended: false,
    created_at: now,
    updated_at: now,
  })

  await setDoc(doc(db, 'profiles', 'mock-user-2'), {
    display_name: 'Ramesh Rao',
    phone_verified: true,
    tier: 'tier2_poster',
    languages: ['Telugu', 'English', 'Hindi'],
    halton_town: 'Oakville',
    location_label: 'Near Dundas St & Trafalgar Rd, Oakville',
    vsc_status: null,
    availability: 'emergency_available',
    emergency_note: 'Available today for urgent plumbing calls across Halton.',
    bio: 'Licensed master plumber serving Halton & Peel families for 12+ years.',
    is_admin: false,
    is_suspended: false,
    created_at: now,
    updated_at: now,
  })

  await setDoc(doc(db, 'profiles', 'mock-user-3'), {
    display_name: 'Lakshmi Devi',
    phone_verified: true,
    tier: 'tier3_childcare',
    languages: ['Telugu', 'English'],
    halton_town: 'Burlington',
    location_label: 'Near Brant St & Upper Middle Rd, Burlington',
    vsc_status: 'approved',
    availability: 'available',
    bio: 'Experienced community auntie offering pure-veg home childcare.',
    is_admin: false,
    is_suspended: false,
    created_at: now,
    updated_at: now,
  })

  console.log('Seeding tradespeople...')
  await setDoc(doc(db, 'tradespeople', 'trade-sv-plumbing'), {
    profile_id: 'mock-user-2',
    business_name: 'Sri Venkateswara Plumbing',
    category: 'plumber',
    description: 'Expert residential plumbing, leak repair, drain snaking, and water heaters. Speaks Telugu & English.',
    service_area: ['Milton', 'Oakville', 'Burlington'],
    years_experience: 12,
    license_number: 'ON-PLUMB-48219',
    insurance_verified: true,
    diagnostic_fee: 120,
    hourly_rate: 95,
    speaks_telugu: true,
    emergency_24_7: true,
    community_vouched: true,
    avg_rating: 4.8,
    total_reviews: 1,
    is_active: true,
    created_at: now,
    updated_at: now,
  })

  await setDoc(doc(db, 'tradespeople', 'trade-halton-electric'), {
    profile_id: 'mock-user-1',
    business_name: 'Halton Telugu Electrical',
    category: 'electrician',
    description: 'ESA-licensed residential electrician for pot lights, EV chargers, and panel upgrades.',
    service_area: ['Milton', 'Oakville', 'Halton Hills'],
    years_experience: 9,
    license_number: 'ESA-7012345',
    insurance_verified: true,
    diagnostic_fee: 140,
    hourly_rate: 110,
    speaks_telugu: true,
    emergency_24_7: false,
    community_vouched: true,
    avg_rating: 0,
    total_reviews: 0,
    is_active: true,
    created_at: now,
    updated_at: now,
  })

  console.log('Seeding reviews...')
  await setDoc(doc(db, 'reviews', 'trade-sv-plumbing_mock-user-1'), {
    tradesperson_id: 'trade-sv-plumbing',
    reviewer_id: 'mock-user-1',
    reviewer_name: 'Srini Master',
    rating: 5,
    title: 'Prompt and honest pricing',
    body: 'Fixed our basement sump pump quickly on a Sunday morning. Explained everything clearly in Telugu.',
    is_flagged: false,
    is_approved: true,
    created_at: now,
    updated_at: now,
  })

  console.log('Seeding venues...')
  const venues = [
    {
      id: 'venue-milton-sports',
      name: 'Milton Sports Centre — Banquet Room',
      venue_type: 'community_hall',
      description: 'Spacious municipal banquet room with tables, chairs, and ample parking.',
      address: '605 Santa Maria Blvd, Milton, ON L9T 8H4',
      city: 'Milton',
      max_capacity: 200,
      pricing_notes: 'Weekday: $600/day | Weekend: $1,100/day | Includes tables & chairs.',
      full_day_rate: 1100,
      deposit_required: 300,
      external_catering_allowed: true,
      vegetarian_kitchen: true,
      dedicated_veg_kitchen: false,
      alcohol_allowed: true,
      fire_permit_available: false,
      parking_capacity: 150,
      accessibility_compliant: true,
      noise_curfew: '23:00',
      special_rules: 'External South Asian catering allowed with $100 kitchen deposit. No open flames.',
      admin_verified: true,
      is_active: true,
    },
    {
      id: 'venue-oakville-heritage',
      name: 'Oakville Community Centre — Heritage Hall',
      venue_type: 'community_hall',
      description: 'Popular community hall with a dedicated vegetarian prep area for cultural events.',
      address: '55 Navy St, Oakville, ON L6J 2Z3',
      city: 'Oakville',
      max_capacity: 350,
      pricing_notes: 'Weekday: $800/day | Weekend: $1,400/day | Setup: $200/hr.',
      full_day_rate: 1400,
      deposit_required: 500,
      external_catering_allowed: true,
      vegetarian_kitchen: true,
      dedicated_veg_kitchen: true,
      alcohol_allowed: true,
      fire_permit_available: false,
      parking_capacity: 200,
      accessibility_compliant: true,
      noise_curfew: '23:00',
      special_rules: 'Dedicated vegetarian prep area. External South Asian caterers welcome with food handler cert.',
      admin_verified: true,
      is_active: true,
    },
    {
      id: 'venue-burlington-seniors',
      name: 'Burlington Seniors Centre — Main Hall',
      venue_type: 'community_hall',
      description: 'Bright, welcoming hall suited for smaller family celebrations and community meetups.',
      address: '2285 New St, Burlington, ON L7R 1J4',
      city: 'Burlington',
      max_capacity: 120,
      pricing_notes: 'Weekday: $400/half-day | Weekend: $700/day | Kitchen access: $75 extra.',
      full_day_rate: 700,
      deposit_required: 200,
      external_catering_allowed: false,
      vegetarian_kitchen: true,
      dedicated_veg_kitchen: false,
      alcohol_allowed: false,
      fire_permit_available: false,
      parking_capacity: 80,
      accessibility_compliant: true,
      noise_curfew: '22:00',
      special_rules: 'In-house kitchen only. Vegetarian-friendly setup available on request.',
      admin_verified: true,
      is_active: true,
    },
    {
      id: 'venue-halton-hills-cultural',
      name: 'Halton Hills Cultural Centre',
      venue_type: 'community_hall',
      description: 'Flexible cultural hall where traditional ceremonial decor is welcome.',
      address: '9 Church St, Georgetown, ON L7G 2A3',
      city: 'Halton Hills',
      max_capacity: 180,
      pricing_notes: 'Approximate weekend rate $900/day. Contact venue for bookings.',
      full_day_rate: 900,
      deposit_required: 250,
      external_catering_allowed: true,
      vegetarian_kitchen: true,
      dedicated_veg_kitchen: false,
      alcohol_allowed: true,
      fire_permit_available: true,
      parking_capacity: 120,
      accessibility_compliant: true,
      noise_curfew: '23:30',
      special_rules: 'Diyas and flower garlands permitted. Fire permit required for open-flame rituals.',
      admin_verified: false,
      is_active: true,
    },
  ]

  for (const v of venues) {
    await setDoc(doc(db, 'venues', v.id), {
      ...v,
      photo_urls: [],
      avg_rating: 0,
      total_reviews: 0,
      submitted_by: 'mock-user-1',
      created_at: now,
      updated_at: now,
    })
  }

  console.log('Seeding childcare providers...')
  await setDoc(doc(db, 'childcare_providers', 'cc-lakshmi-auntie'), {
    profile_id: 'mock-user-3',
    provider_type: 'auntie',
    years_experience: 10,
    languages_spoken: ['Telugu', 'English'],
    age_groups_served: ['Toddler (1-3)', 'Preschool (3-5)', 'School Age (6-12)'],
    max_children: 3,
    hourly_rate: 22,
    is_volunteer: false,
    available_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    available_hours: '8:30 AM – 5:30 PM',
    pure_vegetarian: true,
    peanut_free: true,
    first_aid_certified: true,
    cpr_certified: true,
    emergency_available: true,
    other_dietary_notes: 'Smoke-free, pet-free home with homemade vegetarian snacks.',
    description: 'Warm, structured home care with Telugu stories, rhymes, and healthy meals.',
    vsc_verified: true,
    avg_rating: 5.0,
    total_reviews: 0,
    is_active: true,
    created_at: now,
    updated_at: now,
  })

  console.log('Seeding bilingual GTA Pro-Tips...')
  const proTips = [
    {
      id: 'tip-elec-rate',
      category: 'electrician',
      tip_type: 'market_rate',
      title_en: 'GTA Electrician Diagnostic Fee',
      title_te: 'GTA ఎలెక్ట్రీషియన్ ఫీజు',
      body_en: 'Licensed electrician diagnostic fees in Halton/GTA typically range from $120–$180. Quotes under $80 can indicate unlicensed work. Always verify their ESA license number.',
      body_te: 'హాల్టన్/GTA లో లైసెన్స్ పొందిన ఎలెక్ట్రీషియన్ డయాగ్నోస్టిక్ ఫీజు సాధారణంగా $120–$180 ఉంటుంది. ఎల్లప్పుడూ ESA లైసెన్స్ నంబర్‌ను తనిఖీ చేయండి.',
      gta_avg_rate: 150,
      sort_order: 1,
    },
    {
      id: 'tip-elec-esa',
      category: 'electrician',
      tip_type: 'compliance',
      title_en: 'ESA Compliance: What to Ask Before Hiring',
      title_te: 'ESA నియంత్రణ ప్రశ్నలు',
      body_en: '1. Ask for their ESA licence number (esa.on.ca)\n2. Pull permits for work over $1,000\n3. Never pay 100% upfront — 30% deposit is standard.',
      body_te: '1. ESA లైసెన్స్ నంబర్ అడగండి\n2. $1,000 కంటే ఎక్కువ పనులకు పర్మిట్ తప్పనిసరి\n3. 100% ముందుగా చెల్లించవద్దు.',
      gta_avg_rate: null,
      sort_order: 2,
    },
    {
      id: 'tip-plumb-rate',
      category: 'plumber',
      tip_type: 'market_rate',
      title_en: 'GTA Plumber Service Call Rates',
      title_te: 'GTA ప్లంబర్ రేట్లు',
      body_en: 'Standard service call: $100–$160 | After-hours emergency: $180–$280 | Drain snaking: $150–$300 | Water heater replacement: $1,200–$1,800. Ask if the diagnostic fee is waived on repair.',
      body_te: 'సాధారణ సర్వీస్ కాల్: $100–$160 | అత్యవసర సమయాలు: $180–$280 | డ్రెయిన్ స్నేకింగ్: $150–$300.',
      gta_avg_rate: 130,
      sort_order: 1,
    },
    {
      id: 'tip-plumb-ask',
      category: 'plumber',
      tip_type: 'interview_question',
      title_en: 'What to Ask Your Plumber',
      title_te: 'ప్లంబర్‌ని ఏమి అడగాలి',
      body_en: '1. Are you licensed in Ontario?\n2. Is your estimate fixed-price?\n3. Do you offer at least a 90-day labour warranty?\n4. Do you carry $2M general liability insurance?',
      body_te: '1. ఒంటారియో లైసెన్స్ ఉందా?\n2. ఫిక్స్‌డ్ ధర అంచనా ఇస్తారా?\n3. కనీసం 90 రోజుల వారంటీ ఉంటుందా?',
      gta_avg_rate: null,
      sort_order: 2,
    },
    {
      id: 'tip-hvac-rate',
      category: 'hvac',
      tip_type: 'market_rate',
      title_en: 'GTA HVAC Pricing Guide',
      title_te: 'GTA HVAC ధర గైడ్',
      body_en: 'AC tune-up: $120–$180 | Furnace inspection: $100–$150 | Central AC install: $3,500–$5,500 | Furnace install: $3,000–$5,000 | Heat pump: $6,000–$12,000.',
      body_te: 'AC ట్యూన్-అప్: $120–$180 | ఫర్నేస్ తనిఖీ: $100–$150 | కొత్త AC: $3,500–$5,500.',
      gta_avg_rate: 140,
      sort_order: 1,
    },
    {
      id: 'tip-handyman-rate',
      category: 'handyman',
      tip_type: 'market_rate',
      title_en: 'GTA Handyman Hourly Rates',
      title_te: 'GTA హ్యాండిమ్యాన్ రేట్లు',
      body_en: 'General handyman: $60–$100/hr | Small drywall repair: $150–$250 | Interior door install: $200–$350.',
      body_te: 'సాధారణ హ్యాండిమ్యాన్: గంటకు $60–$100 | చిన్న డ్రైవాల్ మరమ్మత్తు: $150–$250.',
      gta_avg_rate: 80,
      sort_order: 1,
    },
    {
      id: 'tip-cleaner-rate',
      category: 'cleaner',
      tip_type: 'market_rate',
      title_en: 'Halton House Cleaning Rates',
      title_te: 'హాల్టన్ ఇంటి శుభ్రత రేట్లు',
      body_en: 'Regular 3BR clean: $120–$180 | Deep clean: $250–$400 | Move-in/out: $300–$500. Bi-weekly bookings save $20–$40 per visit.',
      body_te: 'సాధారణ 3BR శుభ్రత: $120–$180 | డీప్ క్లీన్: $250–$400.',
      gta_avg_rate: 150,
      sort_order: 1,
    },
  ]

  for (const tip of proTips) {
    await setDoc(doc(db, 'pro_tips', tip.id), { ...tip, is_active: true, created_at: now })
  }

  console.log('Seeding co-op balances & ledger...')
  await setDoc(doc(db, 'coop_balances', 'mock-user-1'), {
    balance: 2,
    hours_earned: 2,
    hours_spent: 0,
    updated_at: now,
  })
  await setDoc(doc(db, 'coop_ledger', 'coop-seed-1'), {
    parent_id: 'mock-user-1',
    counterpart_id: 'mock-user-3',
    transaction_type: 'credit',
    hours: 2,
    description: 'Saturday evening babysitting swap',
    confirmed_by_parent: true,
    confirmed_by_counterpart: true,
    declined: false,
    session_date: now.slice(0, 10),
    created_at: now,
    updated_at: now,
  })

  console.log('Seeding bus buddy match...')
  await setDoc(doc(db, 'bus_buddy_matches', 'bus-seed-1'), {
    parent_a_id: 'mock-user-1',
    parent_name: 'Srini Master',
    school_board: 'HDSB',
    school_name: 'Tiger Jeet Singh Public School',
    pickup_zone_label: 'Near Louis St. Laurent & Thompson Rd, Milton',
    days_matched: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    notes: 'Looking to share morning drop-off rotation around 8:25 AM.',
    is_active: true,
    created_at: now,
    updated_at: now,
  })

  console.log('Done seeding canonical Firestore data!')
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
