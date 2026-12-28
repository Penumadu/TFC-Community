'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { collection, getCountFromServer, query, where } from 'firebase/firestore'
import { db, isFirebaseConfigured } from '@/lib/firebase/client'
import {
  Users,
  Building2,
  Baby,
  Clock,
  Star,
  ShieldCheck,
  Globe,
  Zap,
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  Sparkles,
} from 'lucide-react'
import Header from '@/components/layout/Header'
import { Card, Badge } from '@/components/ui/index'
import { useT } from '@/lib/i18n/LanguageContext'
import { useAuth } from '@/lib/auth/AuthContext'

interface HomeClientProps {
  isAuthenticated: boolean
  stats: {
    members: number | null
    tradespeople: number | null
    venues: number | null
  }
}

export default function HomeClient({ isAuthenticated: authProp, stats }: HomeClientProps) {
  const { t } = useT()
  const { user } = useAuth()
  const isAuthenticated = authProp || Boolean(user)
  const [liveStats, setLiveStats] = useState(stats)

  useEffect(() => {
    if (!user || !isFirebaseConfigured || stats.members !== null) return
    let active = true
    Promise.all([
      getCountFromServer(query(collection(db, 'profiles'), where('is_suspended', '==', false))),
      getCountFromServer(query(collection(db, 'tradespeople'), where('is_active', '==', true))),
      getCountFromServer(
        query(
          collection(db, 'venues'),
          where('is_active', '==', true),
          where('admin_verified', '==', true)
        )
      ),
    ])
      .then(([pSnap, tSnap, vSnap]) => {
        if (!active) return
        setLiveStats({
          members: pSnap.data().count,
          tradespeople: tSnap.data().count,
          venues: vSnap.data().count,
        })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [stats.members, user])

  return (
    <>
      <Header isAuthenticated={isAuthenticated} />

      <main id="main-content">
        {/* HERO */}
        <section
          className="relative overflow-hidden bg-gradient-hero border-b border-white/[0.06]"
          aria-labelledby="hero-heading"
        >
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute -top-24 right-0 w-[30rem] h-[30rem] rounded-full bg-violet-600/20 blur-[120px]" />
            <div className="absolute bottom-0 left-0 w-[24rem] h-[24rem] rounded-full bg-fuchsia-600/15 blur-[110px]" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
            <div className="grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 bg-violet-500/15 border border-violet-400/35 text-violet-200 rounded-full px-4 py-1.5 text-xs font-semibold mb-6 animate-fade-in">
                  <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-pulse" aria-hidden="true" />
                  {t('home.badge')}
                </div>

                <h1
                  id="hero-heading"
                  className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.1] mb-6 animate-fade-in text-white tracking-tight"
                >
                  {t('home.hero_title')}
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed mb-9 max-w-2xl animate-fade-in">
                  {t('home.hero_subtitle')}
                </p>

                <div className="flex flex-wrap gap-3.5 animate-fade-in">
                  <Link
                    href="/directory"
                    className="btn-primary h-12 px-7 text-base shadow-glow"
                  >
                    {t('home.hero_cta_primary')}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/venues"
                    className="btn-outline h-12 px-7 text-base"
                  >
                    {t('home.hero_cta_secondary')}
                  </Link>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-2.5 mt-9 text-xs sm:text-sm text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    Phone &amp; peer-verified network
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-violet-400" aria-hidden="true" />
                    HRPS VSC verified childcare
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-fuchsia-400" aria-hidden="true" />
                    Two-way handshake privacy
                  </span>
                </div>
              </div>

              {/* Right Column — Mockup-inspired Analytics + Glowing Assistant Widget */}
              <div className="lg:col-span-5 space-y-5">
                {/* Community Pulse Widget */}
                <Card className="p-6" aria-label="Community statistics">
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-heading font-semibold text-white text-base">
                      Community Overview
                    </span>
                    <Link
                      href="/directory"
                      className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:border-violet-400/50 transition-colors"
                      aria-label="Open directory"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>

                  {/* Multi-segment luminous gradient bar with dashed connectors */}
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    <div className="h-11 rounded-xl bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#8B5CF6] shadow-[0_0_20px_rgba(236,72,153,0.3)]" />
                    <div className="h-11 rounded-xl bg-gradient-to-r from-[#F97316] to-[#FACC15] shadow-[0_0_20px_rgba(249,115,22,0.25)]" />
                    <div className="h-11 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#34D399] shadow-[0_0_20px_rgba(56,189,248,0.25)]" />
                  </div>

                  <div className="grid grid-cols-3 gap-2 my-2">
                    <div className="flex justify-center">
                      <div className="h-5 border-l border-dashed border-fuchsia-400/50" />
                    </div>
                    <div className="flex justify-center">
                      <div className="h-5 border-l border-dashed border-amber-400/50" />
                    </div>
                    <div className="flex justify-center">
                      <div className="h-5 border-l border-dashed border-emerald-400/50" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { value: liveStats.members, label: t('home.stats_members') },
                      { value: liveStats.tradespeople, label: t('home.stats_tradespeople') },
                      { value: liveStats.venues, label: t('home.stats_venues') },
                    ].map(({ value, label }) => (
                      <div key={label}>
                        <div className="text-2xl font-heading font-bold text-white">
                          {typeof value === 'number' ? value.toLocaleString() : '—'}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-tight">{label}</div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Glowing Purple Quick-Help Card (Mockup bottom-right widget) */}
                <div className="rounded-[24px] p-6 bg-gradient-assistant border border-violet-300/25 shadow-[0_18px_48px_rgba(124,58,237,0.35)]">
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
                      </div>
                      <span className="font-heading font-semibold text-white text-base">
                        How can we help today?
                      </span>
                    </div>
                    <Link
                      href={isAuthenticated ? '/directory' : '/login'}
                      className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors"
                      aria-label="Explore portal"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      href="/directory?emergency=true"
                      className="p-4 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 hover:bg-white/20 transition-all text-white"
                    >
                      <Zap className="w-5 h-5 text-amber-300 mb-3" aria-hidden="true" />
                      <div className="font-semibold text-sm text-white">24/7 Emergency</div>
                      <div className="text-xs text-white/70 mt-0.5">Urgent Halton pros</div>
                    </Link>
                    <Link
                      href="/childcare"
                      className="p-4 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 hover:bg-white/20 transition-all text-white"
                    >
                      <ShieldCheck className="w-5 h-5 text-emerald-300 mb-3" aria-hidden="true" />
                      <div className="font-semibold text-sm text-white">VSC Childcare</div>
                      <div className="text-xs text-white/70 mt-0.5">Verified sitters</div>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* MODULES GRID */}
        <section className="py-16 md:py-20" aria-labelledby="modules-heading">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 id="modules-heading" className="section-title">
                {t('home.modules_heading')}
              </h2>
              <p className="section-subtitle max-w-2xl mx-auto mt-2">
                {t('home.modules_subtitle')}
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {modules.map((mod) => (
                <Link key={mod.href} href={mod.href} className="group block">
                  <Card hover className="h-full p-6 flex flex-col items-center text-center" as="article">
                    <div className={`w-16 h-16 rounded-full p-[2.5px] ${mod.ringClass} mb-4 group-hover:scale-105 transition-transform`}>
                      <div className="w-full h-full rounded-full bg-[#121321] flex items-center justify-center">
                        <mod.icon className="w-7 h-7 text-white" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="font-heading font-bold text-lg text-white mb-2 group-hover:text-violet-300 transition-colors">
                      {t(mod.titleKey)}
                    </h3>
                    <p className="text-slate-400 text-sm leading-relaxed mb-5">
                      {mod.description}
                    </p>
                    <div className="flex flex-wrap justify-center gap-1.5 mt-auto pt-4 border-t border-white/[0.07] w-full">
                      {mod.badges.map((badge) => (
                        <Badge key={badge.text} variant={badge.variant}>
                          {badge.text}
                        </Badge>
                      ))}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* CIRCLE OF TRUST */}
        <section className="py-16 md:py-20 border-t border-white/[0.06]" aria-labelledby="trust-heading">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-10 items-center">
              <div>
                <Badge variant="teal" icon={<ShieldCheck className="w-3 h-3" />} className="mb-4">
                  Circle of Trust
                </Badge>
                <h2 id="trust-heading" className="section-title mb-3">
                  {t('home.trust_heading')}
                </h2>
                <p className="text-slate-400 leading-relaxed mb-7">
                  Every member goes through a verified onboarding process designed specifically
                  to protect families — especially children.
                </p>
                <div className="space-y-3.5">
                  {tiers.map((tier) => (
                    <Card key={tier.label} className="p-4 flex gap-4 items-start">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 ${tier.color}`}
                        aria-hidden="true"
                      >
                        {tier.num}
                      </div>
                      <div>
                        <div className="font-semibold text-white">{tier.label}</div>
                        <div className="text-sm text-slate-400 mt-0.5">{tier.description}</div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              <Card elevated className="p-8">
                <h3 className="font-heading font-bold text-xl text-white mb-6">
                  Privacy-First Architecture
                </h3>
                <ul className="space-y-5">
                  {privacyFeatures.map((f) => (
                    <li key={f.title} className="flex gap-3.5">
                      <div
                        className="w-9 h-9 rounded-full bg-violet-500/15 border border-violet-400/30 flex items-center justify-center flex-shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        <f.icon className="w-4 h-4 text-violet-300" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-white">{f.title}</div>
                        <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">{f.description}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 px-4" aria-labelledby="cta-heading">
          <div className="max-w-5xl mx-auto rounded-[28px] bg-gradient-assistant border border-violet-300/25 p-10 md:p-14 text-center shadow-[0_20px_60px_rgba(124,58,237,0.32)]">
            <h2 id="cta-heading" className="font-heading text-3xl md:text-4xl font-bold text-white mb-4">
              {t('home.cta_heading')}
            </h2>
            <p className="text-white/85 text-base sm:text-lg mb-8 max-w-2xl mx-auto">
              {t('home.cta_subtitle')}
            </p>
            <Link
              href={isAuthenticated ? '/directory' : '/login'}
              className="inline-flex items-center justify-center gap-2.5 h-12 px-8 text-base font-semibold rounded-full bg-white text-[#121321] hover:bg-violet-50 hover:text-[#121321] shadow-elevated transition-all active:scale-[0.98]"
            >
              {isAuthenticated ? t('home.cta_button_auth') : t('home.cta_button')}
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/[0.06] bg-[#07070D] text-slate-400 py-10" role="contentinfo">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-sm">
            <div className="font-heading font-bold text-white text-base">
              TFC Community Portal
            </div>
            <div>
              Serving Telugu families in{' '}
              <span className="text-violet-300 font-medium">
                Milton · Oakville · Burlington · Halton Hills
              </span>
            </div>
            <div className="text-slate-500">© {new Date().getFullYear()} TFC Community Portal</div>
          </div>
        </div>
      </footer>
    </>
  )
}

const modules: {
  href: string
  icon: typeof Users
  ringClass: string
  titleKey: string
  description: string
  badges: { text: string; variant: 'gold' | 'teal' | 'green' | 'orange' }[]
}[] = [
  {
    href: '/directory',
    icon: Users,
    ringClass: 'ring-gradient-violet',
    titleKey: 'home.section_directory',
    description:
      'Find Telugu-speaking plumbers, electricians, inspectors, mortgage agents, and HVAC pros in Halton with ratings and GTA pro-tips.',
    badges: [
      { text: 'Speaks Telugu', variant: 'teal' },
      { text: 'Emergency 24/7', variant: 'orange' },
    ],
  },
  {
    href: '/venues',
    icon: Building2,
    ringClass: 'ring-gradient-amber',
    titleKey: 'home.section_venues',
    description:
      'Browse verified community halls, auditoriums, and banquet spaces with capacity, catering rules, and pure veg kitchens.',
    badges: [
      { text: 'Ext. Catering OK', variant: 'green' },
      { text: 'Veg Kitchen', variant: 'teal' },
    ],
  },
  {
    href: '/childcare',
    icon: Baby,
    ringClass: 'ring-gradient-emerald',
    titleKey: 'home.section_childcare',
    description:
      'VSC-verified sitters, community aunties, and students — filtered by language, pure veg household, and peanut-free homes.',
    badges: [
      { text: 'VSC Verified', variant: 'gold' },
      { text: 'Pure Veg Option', variant: 'green' },
    ],
  },
  {
    href: '/coop',
    icon: Clock,
    ringClass: 'ring-gradient-cyan',
    titleKey: 'home.section_coop',
    description:
      'Trade childcare hours with trusted parents nearby and coordinate HDSB/HDCSB school bus buddies.',
    badges: [
      { text: 'Co-op Model', variant: 'teal' },
      { text: 'School Buddy', variant: 'orange' },
    ],
  },
]

const tiers = [
  {
    num: '1',
    color: 'bg-gradient-to-br from-violet-500 to-indigo-600',
    label: 'Tier 1 — Verified Member',
    description: 'Canadian mobile number or verified account. Can browse all directories.',
  },
  {
    num: '2',
    color: 'bg-gradient-to-br from-fuchsia-500 to-violet-600',
    label: 'Tier 2 — Community Poster',
    description: 'Requires 2 peer vouches from established members. Unlocks trusted poster status.',
  },
  {
    num: '3',
    color: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    label: 'Tier 3 — VSC Verified',
    description: 'HRPS Vulnerable Sector Check submitted and admin-approved for childcare.',
  },
]

const privacyFeatures = [
  {
    icon: Globe,
    title: 'Fuzzy Location Circles',
    description: 'Your exact address is never shown. Only your approximate Halton area is displayed.',
  },
  {
    icon: Zap,
    title: 'Two-Way Handshake',
    description: 'Contact details are only revealed after BOTH parties click "Accept" — never one-sided.',
  },
  {
    icon: ShieldCheck,
    title: 'Admin-Reviewed VSC',
    description: 'Police check references are verified privately by admins. Only a gold badge displays publicly.',
  },
  {
    icon: Star,
    title: "No Children's Names",
    description: "Children's names, ages, and home addresses are never stored or displayed anywhere.",
  },
]
