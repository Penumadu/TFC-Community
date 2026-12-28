'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore'
import {
  Users,
  Building2,
  Baby,
  ShieldAlert,
  ShieldCheck,
  Flag,
  Lightbulb,
  CheckCircle,
  XCircle,
  Search,
  Plus,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { useT } from '@/lib/i18n/LanguageContext'
import { formatShortDate, recalculateEntityRating } from '@/lib/firebase/firestore-helpers'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, VscBadge } from '@/components/ui/index'
import ModerationTable from '@/components/admin/ModerationTable'
import {
  TRADE_CATEGORIES,
  formatCategoryLabel,
  getTierLabel,
  normalizeProfile,
  normalizeTimestamp,
  normalizeVenue,
  type EntityCollection,
  type ProTip,
  type ReviewCollection,
  type TipType,
  type TradeCategory,
  type UserProfile,
  type Venue,
  type VscSubmission,
} from '@/lib/types/domain'

type AdminTab = 'venues' | 'vsc' | 'reviews' | 'members' | 'tips'

interface FlaggedReviewItem {
  id: string
  reviewsCollection: ReviewCollection
  entityCollection: EntityCollection
  entityId: string
  reviewer_name: string
  rating: number
  title: string | null
  body: string | null
  flag_reason: string | null
  created_at: string | null
}

export default function AdminDashboardClient() {
  const { user, profile, loading: authLoading } = useAuth()
  const { t } = useT()
  const [tab, setTab] = useState<AdminTab>('venues')

  const [metrics, setMetrics] = useState({
    tradespeople: 0,
    verifiedVenues: 0,
    childcare: 0,
  })
  const [pendingVenues, setPendingVenues] = useState<Venue[]>([])
  const [vscList, setVscList] = useState<VscSubmission[]>([])
  const [flaggedReviews, setFlaggedReviews] = useState<FlaggedReviewItem[]>([])
  const [members, setMembers] = useState<UserProfile[]>([])
  const [memberSearch, setMemberSearch] = useState('')
  const [proTips, setProTips] = useState<ProTip[]>([])

  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [tipForm, setTipForm] = useState({
    category: 'plumber' as TradeCategory,
    tip_type: 'market_rate' as TipType,
    title_en: '',
    title_te: '',
    body_en: '',
    body_te: '',
    gta_avg_rate: '',
  })

  const loadAll = useCallback(async () => {
    if (!user || !profile?.is_admin) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [
        tradesSnap,
        venuesSnap,
        childcareSnap,
        vscSnap,
        profilesSnap,
        tipsSnap,
        r1Snap,
        r2Snap,
        r3Snap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'tradespeople'), where('is_active', '==', true))),
        getDocs(collection(db, 'venues')),
        getDocs(query(collection(db, 'childcare_providers'), where('is_active', '==', true))),
        getDocs(collection(db, 'vsc_submissions')).catch(() => null),
        getDocs(collection(db, 'profiles')).catch(() => null),
        getDocs(collection(db, 'pro_tips')).catch(() => null),
        getDocs(query(collection(db, 'reviews'), where('is_flagged', '==', true))).catch(() => null),
        getDocs(query(collection(db, 'venue_reviews'), where('is_flagged', '==', true))).catch(() => null),
        getDocs(query(collection(db, 'childcare_reviews'), where('is_flagged', '==', true))).catch(() => null),
      ])

      const allVenues = venuesSnap.docs.map((d) => normalizeVenue(d.id, d.data()))
      const verifiedCount = allVenues.filter((v) => v.is_active && v.admin_verified).length
      const pending = allVenues.filter((v) => v.is_active && !v.admin_verified)

      setMetrics({
        tradespeople: tradesSnap.size,
        verifiedVenues: verifiedCount,
        childcare: childcareSnap.size,
      })
      setPendingVenues(pending)

      const memberList = (profilesSnap?.docs ?? []).map((d) => normalizeProfile(d.id, d.data()))
      setMembers(memberList.sort((a, b) => a.display_name.localeCompare(b.display_name)))
      const nameMap = new Map(memberList.map((m) => [m.id, m.display_name]))

      const submissions: VscSubmission[] = (vscSnap?.docs ?? []).map((d) => {
        const data = d.data()
        return {
          id: d.id,
          user_id: String(data.user_id ?? d.id),
          display_name:
            (typeof data.display_name === 'string' && data.display_name) ||
            nameMap.get(d.id) ||
            'Member',
          reference_number: String(data.reference_number ?? ''),
          issuing_agency: String(data.issuing_agency ?? 'HRPS'),
          issue_date: String(data.issue_date ?? ''),
          expiry_date: String(data.expiry_date ?? ''),
          attested: Boolean(data.attested),
          status: (data.status ?? 'pending') as VscSubmission['status'],
          admin_note: typeof data.admin_note === 'string' ? data.admin_note : null,
          submitted_at: normalizeTimestamp(data.submitted_at) ?? '',
          reviewed_at: normalizeTimestamp(data.reviewed_at),
          reviewed_by: typeof data.reviewed_by === 'string' ? data.reviewed_by : null,
        }
      })
      submissions.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1
        if (b.status === 'pending' && a.status !== 'pending') return 1
        return (b.submitted_at ?? '').localeCompare(a.submitted_at ?? '')
      })
      setVscList(submissions)

      const flagged: FlaggedReviewItem[] = []
      const pushFlagged = (
        snap: typeof r1Snap,
        reviewsCollection: ReviewCollection,
        entityCollection: EntityCollection,
        idField: string
      ) => {
        for (const d of snap?.docs ?? []) {
          const data = d.data()
          if (data.is_approved === false) continue
          flagged.push({
            id: d.id,
            reviewsCollection,
            entityCollection,
            entityId: String(data[idField] ?? ''),
            reviewer_name:
              (typeof data.reviewer_name === 'string' && data.reviewer_name) ||
              nameMap.get(String(data.reviewer_id ?? '')) ||
              'Member',
            rating: Number(data.rating ?? 0),
            title: typeof data.title === 'string' ? data.title : null,
            body: typeof data.body === 'string' ? data.body : null,
            flag_reason: typeof data.flag_reason === 'string' ? data.flag_reason : null,
            created_at: normalizeTimestamp(data.created_at),
          })
        }
      }
      pushFlagged(r1Snap, 'reviews', 'tradespeople', 'tradesperson_id')
      pushFlagged(r2Snap, 'venue_reviews', 'venues', 'venue_id')
      pushFlagged(r3Snap, 'childcare_reviews', 'childcare_providers', 'provider_id')
      setFlaggedReviews(flagged)

      const tips: ProTip[] = (tipsSnap?.docs ?? []).map((d) => {
        const data = d.data()
        return {
          id: d.id,
          category: (data.category ?? 'other') as TradeCategory,
          title_en: String(data.title_en ?? ''),
          title_te: typeof data.title_te === 'string' ? data.title_te : null,
          body_en: String(data.body_en ?? ''),
          body_te: typeof data.body_te === 'string' ? data.body_te : null,
          tip_type: (data.tip_type ?? 'general') as TipType,
          gta_avg_rate: typeof data.gta_avg_rate === 'number' ? data.gta_avg_rate : null,
          sort_order: typeof data.sort_order === 'number' ? data.sort_order : 0,
          is_active: data.is_active !== false,
        }
      })
      setProTips(tips)
    } catch (err) {
      console.error('Admin dashboard load error:', err)
      setError('Failed to load admin dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [profile?.is_admin, user])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll()
    }, 0)
    return () => clearTimeout(t)
  }, [loadAll])

  const handleVscDecision = async (sub: VscSubmission, approve: boolean) => {
    if (!user) return
    setActionId(sub.id)
    setError(null)
    setNotice(null)
    try {
      const now = new Date().toISOString()
      await updateDoc(doc(db, 'vsc_submissions', sub.id), {
        status: approve ? 'approved' : 'rejected',
        admin_note: approve ? 'Verified by administrator.' : 'Reference could not be verified. Please resubmit.',
        reviewed_at: now,
        reviewed_by: user.uid,
      })

      await updateDoc(doc(db, 'profiles', sub.user_id), {
        vsc_status: approve ? 'approved' : 'rejected',
        tier: approve ? 'tier3_childcare' : 'tier2_poster',
        vsc_verified_at: approve ? now : null,
        vsc_expiry: approve ? sub.expiry_date : null,
        updated_at: now,
      })

      // Sync vsc_verified on user's childcare provider listings
      const ccSnap = await getDocs(
        query(collection(db, 'childcare_providers'), where('profile_id', '==', sub.user_id))
      )
      await Promise.all(
        ccSnap.docs.map((d) =>
          updateDoc(doc(db, 'childcare_providers', d.id), {
            vsc_verified: approve,
            updated_at: now,
          })
        )
      )

      setNotice(approve ? `VSC approved for ${sub.display_name}!` : `VSC rejected for ${sub.display_name}.`)
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process VSC decision.')
    } finally {
      setActionId(null)
    }
  }

  const handleReviewDecision = async (item: FlaggedReviewItem, remove: boolean) => {
    setActionId(item.id)
    setError(null)
    setNotice(null)
    try {
      await updateDoc(doc(db, item.reviewsCollection, item.id), {
        is_flagged: false,
        is_approved: !remove,
        updated_at: new Date().toISOString(),
      })
      if (remove && item.entityId) {
        await recalculateEntityRating(item.entityCollection, item.reviewsCollection, item.entityId)
      }
      setNotice(remove ? 'Review removed and rating recalculated.' : 'Flag dismissed; review remains published.')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to moderate review.')
    } finally {
      setActionId(null)
    }
  }

  const handleToggleMemberFlag = async (
    target: UserProfile,
    field: 'is_admin' | 'is_suspended'
  ) => {
    if (!user || target.id === user.uid) return
    setActionId(target.id)
    setError(null)
    try {
      await updateDoc(doc(db, 'profiles', target.id), {
        [field]: !target[field],
        updated_at: new Date().toISOString(),
      })
      setMembers((prev) =>
        prev.map((m) => (m.id === target.id ? { ...m, [field]: !m[field] } : m))
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member.')
    } finally {
      setActionId(null)
    }
  }

  const handleSyncVouched = async (target: UserProfile) => {
    setActionId(target.id)
    setError(null)
    try {
      const vouchesSnap = await getDocs(
        query(collection(db, 'vouches'), where('vouchee_id', '==', target.id))
      )
      const acceptedCount = vouchesSnap.docs.filter((d) => d.data().status === 'accepted').length
      const vouched = acceptedCount >= 2
      const tradesSnap = await getDocs(
        query(collection(db, 'tradespeople'), where('profile_id', '==', target.id))
      )
      await Promise.all(
        tradesSnap.docs.map((d) =>
          updateDoc(doc(db, 'tradespeople', d.id), {
            community_vouched: vouched,
            updated_at: new Date().toISOString(),
          })
        )
      )
      setNotice(
        `Synced ${tradesSnap.size} listing(s) for ${target.display_name} (${acceptedCount} accepted vouches).`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync vouched status.')
    } finally {
      setActionId(null)
    }
  }

  const handleCreateTip = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tipForm.title_en.trim() || !tipForm.body_en.trim()) return
    setActionId('new-tip')
    setError(null)
    setNotice(null)
    try {
      await addDoc(collection(db, 'pro_tips'), {
        category: tipForm.category,
        tip_type: tipForm.tip_type,
        title_en: tipForm.title_en.trim(),
        title_te: tipForm.title_te.trim() || null,
        body_en: tipForm.body_en.trim(),
        body_te: tipForm.body_te.trim() || null,
        gta_avg_rate: tipForm.gta_avg_rate ? Number(tipForm.gta_avg_rate) : null,
        sort_order: proTips.length + 1,
        is_active: true,
        created_at: new Date().toISOString(),
      })
      setTipForm({
        category: 'plumber',
        tip_type: 'market_rate',
        title_en: '',
        title_te: '',
        body_en: '',
        body_te: '',
        gta_avg_rate: '',
      })
      setNotice('New GTA Pro-Tip created!')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create Pro-Tip.')
    } finally {
      setActionId(null)
    }
  }

  const handleToggleTip = async (tip: ProTip) => {
    setActionId(tip.id)
    try {
      await updateDoc(doc(db, 'pro_tips', tip.id), {
        is_active: !tip.is_active,
        updated_at: new Date().toISOString(),
      })
      setProTips((prev) => prev.map((t) => (t.id === tip.id ? { ...t, is_active: !t.is_active } : t)))
    } finally {
      setActionId(null)
    }
  }

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) =>
      `${m.display_name} ${m.halton_town ?? ''} ${m.tier}`.toLowerCase().includes(q)
    )
  }, [memberSearch, members])

  const pendingVscCount = vscList.filter((v) => v.status === 'pending').length
  const totalPending = pendingVenues.length + pendingVscCount + flaggedReviews.length

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto py-12 px-4 md:px-8 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    )
  }

  if (!profile?.is_admin) {
    return (
      <div className="max-w-7xl mx-auto py-16 px-4 md:px-8 text-center animate-fade-in">
        <ShieldAlert className="w-16 h-16 text-danger mx-auto mb-4" />
        <h1 className="font-heading font-bold text-3xl text-text mb-2">Access Denied</h1>
        <p className="text-text-muted">You do not have permission to view the admin dashboard.</p>
      </div>
    )
  }

  const statCards = [
    { label: 'Active Tradespeople', value: metrics.tradespeople, icon: Users, color: 'text-primary-dark', bg: 'bg-primary/10' },
    { label: 'Verified Venues', value: metrics.verifiedVenues, icon: Building2, color: 'text-secondary', bg: 'bg-secondary/10' },
    { label: 'Childcare Providers', value: metrics.childcare, icon: Baby, color: 'text-success', bg: 'bg-success/10' },
    { label: 'Pending Actions', value: totalPending, icon: ShieldAlert, color: 'text-danger', bg: 'bg-danger/10' },
  ]

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="font-heading font-bold text-3xl text-text mb-1">{t('admin.title')}</h1>
        <p className="text-text-muted">{t('admin.subtitle')}</p>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
        {statCards.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.label} className="p-6 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${stat.bg}`}>
                <Icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                  {stat.label}
                </p>
                <p className="text-2xl font-bold text-text">{loading ? '—' : stat.value}</p>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-white/[0.12]">
        {[
          { id: 'venues' as const, label: `${t('admin.tab_venues')} (${pendingVenues.length})`, icon: Building2 },
          { id: 'vsc' as const, label: `${t('admin.tab_vsc')} (${pendingVscCount})`, icon: ShieldCheck },
          { id: 'reviews' as const, label: `${t('admin.tab_reviews')} (${flaggedReviews.length})`, icon: Flag },
          { id: 'members' as const, label: `${t('admin.tab_members')} (${members.length})`, icon: Users },
          { id: 'tips' as const, label: `${t('admin.tab_tips')} (${proTips.length})`, icon: Lightbulb },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === id
                ? 'border-secondary text-secondary'
                : 'border-transparent text-text-muted hover:text-text'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mb-6 bg-danger/10 text-danger border border-danger/20 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-6 bg-success/10 text-success-dark border border-success/20 rounded-lg px-4 py-3 text-sm">
          {notice}
        </div>
      )}

      {loading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <>
          {tab === 'venues' && <ModerationTable venues={pendingVenues} onUpdated={loadAll} />}

          {tab === 'vsc' && (
            <div className="space-y-3">
              {vscList.length === 0 ? (
                <Card className="p-8 text-center text-text-muted">No VSC submissions yet.</Card>
              ) : (
                vscList.map((sub) => (
                  <Card key={sub.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading font-bold text-text">{sub.display_name}</span>
                        {sub.status === 'approved' ? (
                          <VscBadge />
                        ) : (
                          <Badge variant={sub.status === 'pending' ? 'orange' : 'red'}>
                            {sub.status}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-text mt-1">
                        Ref: <code className="bg-white/[0.06] px-1.5 py-0.5 rounded">{sub.reference_number}</code> · {sub.issuing_agency}
                      </p>
                      <p className="text-xs text-text-muted mt-1">
                        Issued {formatShortDate(sub.issue_date)} · Expires {formatShortDate(sub.expiry_date)} · Submitted {formatShortDate(sub.submitted_at)}
                      </p>
                    </div>
                    {sub.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={actionId === sub.id}
                          leftIcon={<CheckCircle className="w-4 h-4" />}
                          onClick={() => void handleVscDecision(sub, true)}
                        >
                          Approve Tier 3
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={actionId === sub.id}
                          leftIcon={<XCircle className="w-4 h-4 text-danger" />}
                          onClick={() => void handleVscDecision(sub, false)}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-3">
              {flaggedReviews.length === 0 ? (
                <Card className="p-8 text-center text-text-muted">No flagged reviews to review.</Card>
              ) : (
                flaggedReviews.map((r) => (
                  <Card key={`${r.reviewsCollection}-${r.id}`} className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant="orange">{r.reviewsCollection.replace('_', ' ')}</Badge>
                        <span className="font-semibold text-sm text-text">
                          {r.reviewer_name} · {r.rating}/5 ★
                        </span>
                      </div>
                      {r.title && <p className="font-semibold text-text">{r.title}</p>}
                      {r.body && <p className="text-sm text-text-muted mt-1">{r.body}</p>}
                      {r.flag_reason && (
                        <p className="text-xs text-danger mt-2">Reason: {r.flag_reason}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        loading={actionId === r.id}
                        onClick={() => void handleReviewDecision(r, false)}
                      >
                        Dismiss Flag
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={actionId === r.id}
                        onClick={() => void handleReviewDecision(r, true)}
                      >
                        Remove Review
                      </Button>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'members' && (
            <div className="space-y-4">
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="search"
                  className="input pl-9"
                  placeholder="Search members by name, town, tier..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                />
              </div>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-white/[0.04] border-b border-white/[0.08]">
                        <th className="px-5 py-3 text-xs font-semibold text-text-muted uppercase">Member</th>
                        <th className="px-5 py-3 text-xs font-semibold text-text-muted uppercase">Town</th>
                        <th className="px-5 py-3 text-xs font-semibold text-text-muted uppercase">Tier</th>
                        <th className="px-5 py-3 text-xs font-semibold text-text-muted uppercase">Flags</th>
                        <th className="px-5 py-3 text-xs font-semibold text-text-muted uppercase text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.07]">
                      {filteredMembers.map((m) => (
                        <tr key={m.id} className="hover:bg-white/[0.04]">
                          <td className="px-5 py-3 font-medium text-text">{m.display_name}</td>
                          <td className="px-5 py-3 text-sm text-text-muted">{m.halton_town || '—'}</td>
                          <td className="px-5 py-3">
                            <Badge variant={m.tier === 'tier3_childcare' ? 'gold' : m.tier === 'tier2_poster' ? 'orange' : 'teal'}>
                              {getTierLabel(m.tier).split('—')[0].trim()}
                            </Badge>
                          </td>
                          <td className="px-5 py-3 space-x-1">
                            {m.is_admin && <Badge variant="teal">Admin</Badge>}
                            {m.is_suspended && <Badge variant="red">Suspended</Badge>}
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              loading={actionId === m.id}
                              onClick={() => void handleSyncVouched(m)}
                            >
                              Sync Vouch
                            </Button>
                            {m.id !== user?.uid && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={actionId === m.id}
                                  onClick={() => void handleToggleMemberFlag(m, 'is_admin')}
                                >
                                  {m.is_admin ? 'Revoke Admin' : 'Make Admin'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant={m.is_suspended ? 'secondary' : 'danger'}
                                  disabled={actionId === m.id}
                                  onClick={() => void handleToggleMemberFlag(m, 'is_suspended')}
                                >
                                  {m.is_suspended ? 'Unsuspend' : 'Suspend'}
                                </Button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {tab === 'tips' && (
            <div className="space-y-6">
              <Card className="p-6">
                <h2 className="font-heading font-bold text-lg text-text mb-4 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-secondary" />
                  Add GTA Pro-Tip
                </h2>
                <form onSubmit={handleCreateTip} className="space-y-4">
                  <div className="grid sm:grid-cols-3 gap-4">
                    <select
                      className="input"
                      value={tipForm.category}
                      onChange={(e) => setTipForm((p) => ({ ...p, category: e.target.value as TradeCategory }))}
                    >
                      {TRADE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                    <select
                      className="input"
                      value={tipForm.tip_type}
                      onChange={(e) => setTipForm((p) => ({ ...p, tip_type: e.target.value as TipType }))}
                    >
                      <option value="market_rate">Market Rate</option>
                      <option value="interview_question">Interview Question</option>
                      <option value="bargaining_strategy">Bargaining Tip</option>
                      <option value="compliance">Compliance</option>
                      <option value="general">General</option>
                    </select>
                    <input
                      type="number"
                      className="input"
                      placeholder="GTA Avg Rate $ (optional)"
                      value={tipForm.gta_avg_rate}
                      onChange={(e) => setTipForm((p) => ({ ...p, gta_avg_rate: e.target.value }))}
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      className="input"
                      placeholder="Title (English)"
                      value={tipForm.title_en}
                      onChange={(e) => setTipForm((p) => ({ ...p, title_en: e.target.value }))}
                      required
                    />
                    <input
                      type="text"
                      className="input"
                      placeholder="Title (Telugu — optional)"
                      value={tipForm.title_te}
                      onChange={(e) => setTipForm((p) => ({ ...p, title_te: e.target.value }))}
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <textarea
                      rows={3}
                      className="input"
                      placeholder="Tip body (English)"
                      value={tipForm.body_en}
                      onChange={(e) => setTipForm((p) => ({ ...p, body_en: e.target.value }))}
                      required
                    />
                    <textarea
                      rows={3}
                      className="input"
                      placeholder="Tip body (Telugu — optional)"
                      value={tipForm.body_te}
                      onChange={(e) => setTipForm((p) => ({ ...p, body_te: e.target.value }))}
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm" loading={actionId === 'new-tip'}>
                    Publish Pro-Tip
                  </Button>
                </form>
              </Card>

              <div className="space-y-3">
                {proTips.map((tip) => (
                  <Card key={tip.id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant="teal">{formatCategoryLabel(tip.category)}</Badge>
                        <Badge variant="gray">{tip.tip_type}</Badge>
                        {!tip.is_active && <Badge variant="red">Hidden</Badge>}
                      </div>
                      <p className="font-semibold text-text">{tip.title_en}</p>
                      <p className="text-xs text-text-muted mt-1 line-clamp-2">{tip.body_en}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={actionId === tip.id}
                      onClick={() => void handleToggleTip(tip)}
                    >
                      {tip.is_active ? 'Hide' : 'Show'}
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
