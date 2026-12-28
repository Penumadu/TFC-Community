'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import {
  ShieldCheck,
  Users,
  Handshake,
  Briefcase,
  CheckCircle,
  XCircle,
  Clock,
  Phone,
  Mail,
  ShieldAlert,
  UserCheck,
  Bookmark,
  Trash2,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { useT } from '@/lib/i18n/LanguageContext'
import { checkAndPromoteTier2, formatShortDate } from '@/lib/firebase/firestore-helpers'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, VscBadge } from '@/components/ui/index'
import ProfileForm from '@/components/profile/ProfileForm'
import {
  loadSavedBookmarks,
  removeSavedBookmark,
  type SavedBookmark,
} from '@/components/shared/SaveShareButtons'
import {
  getTierLabel,
  normalizeChildcareProvider,
  normalizeProfile,
  normalizeTimestamp,
  normalizeTradesperson,
  normalizeVenue,
  type ChildcareProvider,
  type HandshakeContact,
  type HandshakeRequest,
  type Tradesperson,
  type UserProfile,
  type Venue,
  type Vouch,
  type VscSubmission,
} from '@/lib/types/domain'

type Tab = 'settings' | 'trust' | 'connections' | 'listings'

export default function ProfileClient() {
  const { user, profile, refreshProfile } = useAuth()
  const { t } = useT()
  const [activeTab, setActiveTab] = useState<Tab>('settings')

  // Trust state
  const [members, setMembers] = useState<UserProfile[]>([])
  const [vouches, setVouches] = useState<Vouch[]>([])
  const [vouchTargetId, setVouchTargetId] = useState('')
  const [vouchMessage, setVouchMessage] = useState('')
  const [vscSub, setVscSub] = useState<VscSubmission | null>(null)
  const [vscForm, setVscForm] = useState({
    reference_number: '',
    issuing_agency: 'Halton Regional Police Service (HRPS)',
    issue_date: '',
    expiry_date: '',
    attested: false,
  })

  // Handshakes state
  const [handshakes, setHandshakes] = useState<(HandshakeRequest & { other_name?: string; unlocked_contact?: HandshakeContact | null })[]>([])

  // My listings & bookmarks state
  const [myTrades, setMyTrades] = useState<Tradesperson[]>([])
  const [myChildcare, setMyChildcare] = useState<ChildcareProvider[]>([])
  const [myVenues, setMyVenues] = useState<Venue[]>([])
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([])

  const [loadingExtra, setLoadingExtra] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const hash = window.location.hash.replace('#', '')
    const nextTab: Tab | null =
      hash === 'vsc' || hash === 'trust'
        ? 'trust'
        : hash === 'connections'
          ? 'connections'
          : hash === 'listings'
            ? 'listings'
            : null
    if (!nextTab) return
    const t = setTimeout(() => setActiveTab(nextTab), 0)
    return () => clearTimeout(t)
  }, [])

  const loadAll = useCallback(async () => {
    if (!user) return
    setLoadingExtra(true)
    try {
      const [
        profilesSnap,
        vouchesOutSnap,
        vouchesInSnap,
        vscSnap,
        hsSentSnap,
        hsRecvSnap,
        tradesSnap,
        ccSnap,
        venuesSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'profiles'), where('is_suspended', '==', false))).catch(() => null),
        getDocs(query(collection(db, 'vouches'), where('voucher_id', '==', user.uid))).catch(() => null),
        getDocs(query(collection(db, 'vouches'), where('vouchee_id', '==', user.uid))).catch(() => null),
        getDoc(doc(db, 'vsc_submissions', user.uid)).catch(() => null),
        getDocs(query(collection(db, 'handshake_requests'), where('requester_id', '==', user.uid))).catch(() => null),
        getDocs(query(collection(db, 'handshake_requests'), where('responder_id', '==', user.uid))).catch(() => null),
        getDocs(query(collection(db, 'tradespeople'), where('profile_id', '==', user.uid))).catch(() => null),
        getDocs(query(collection(db, 'childcare_providers'), where('profile_id', '==', user.uid))).catch(() => null),
        getDocs(query(collection(db, 'venues'), where('submitted_by', '==', user.uid))).catch(() => null),
      ])

      const allProfiles = profilesSnap
        ? profilesSnap.docs.map((d) => normalizeProfile(d.id, d.data()))
        : []
      setMembers(allProfiles.filter((p) => p.id !== user.uid && !p.is_suspended))
      const nameMap = new Map(allProfiles.map((p) => [p.id, p.display_name]))

      // Merge vouches
      const vouchMap = new Map<string, Vouch>()
      for (const d of [...(vouchesOutSnap?.docs ?? []), ...(vouchesInSnap?.docs ?? [])]) {
        const data = d.data()
        vouchMap.set(d.id, {
          id: d.id,
          voucher_id: String(data.voucher_id ?? ''),
          vouchee_id: String(data.vouchee_id ?? ''),
          status: (data.status ?? 'pending') as Vouch['status'],
          vouch_message: typeof data.vouch_message === 'string' ? data.vouch_message : null,
          created_at: normalizeTimestamp(data.created_at),
          resolved_at: normalizeTimestamp(data.resolved_at),
          voucher_name: nameMap.get(String(data.voucher_id ?? '')) ?? 'Community Member',
          vouchee_name: nameMap.get(String(data.vouchee_id ?? '')) ?? 'Community Member',
        })
      }
      setVouches(Array.from(vouchMap.values()))

      // VSC submission
      if (vscSnap?.exists()) {
        const d = vscSnap.data()
        setVscSub({
          id: vscSnap.id,
          user_id: user.uid,
          reference_number: String(d.reference_number ?? ''),
          issuing_agency: String(d.issuing_agency ?? 'HRPS'),
          issue_date: String(d.issue_date ?? ''),
          expiry_date: String(d.expiry_date ?? ''),
          attested: Boolean(d.attested),
          status: (d.status ?? 'pending') as VscSubmission['status'],
          admin_note: typeof d.admin_note === 'string' ? d.admin_note : null,
          submitted_at: normalizeTimestamp(d.submitted_at) ?? '',
          reviewed_at: normalizeTimestamp(d.reviewed_at),
        })
      }

      // Handshakes
      const hsMap = new Map<string, HandshakeRequest & { other_name?: string; unlocked_contact?: HandshakeContact | null }>()
      for (const d of [...(hsSentSnap?.docs ?? []), ...(hsRecvSnap?.docs ?? [])]) {
        const data = d.data()
        const reqId = String(data.requester_id ?? '')
        const resId = String(data.responder_id ?? '')
        const otherUid = reqId === user.uid ? resId : reqId
        let unlocked_contact: HandshakeContact | null = null
        if (data.status === 'unlocked') {
          const cSnap = await getDoc(doc(db, 'handshake_requests', d.id, 'contacts', otherUid)).catch(() => null)
          if (cSnap?.exists()) unlocked_contact = cSnap.data() as HandshakeContact
        }
        hsMap.set(d.id, {
          id: d.id,
          requester_id: reqId,
          responder_id: resId,
          context_type: data.context_type ?? 'tradesperson',
          context_id: typeof data.context_id === 'string' ? data.context_id : null,
          context_label: typeof data.context_label === 'string' ? data.context_label : null,
          status: (data.status ?? 'requested') as HandshakeRequest['status'],
          requester_message: typeof data.requester_message === 'string' ? data.requester_message : null,
          responder_message: typeof data.responder_message === 'string' ? data.responder_message : null,
          requester_accepted_at: normalizeTimestamp(data.requester_accepted_at),
          responder_accepted_at: normalizeTimestamp(data.responder_accepted_at),
          unlocked_at: normalizeTimestamp(data.unlocked_at),
          expires_at: normalizeTimestamp(data.expires_at) ?? '',
          created_at: normalizeTimestamp(data.created_at),
          other_name: nameMap.get(otherUid) ?? 'Community Member',
          unlocked_contact,
        })
      }
      setHandshakes(
        Array.from(hsMap.values()).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
      )

      setMyTrades((tradesSnap?.docs ?? []).map((d) => normalizeTradesperson(d.id, d.data())))
      setMyChildcare((ccSnap?.docs ?? []).map((d) => normalizeChildcareProvider(d.id, d.data())))
      setMyVenues((venuesSnap?.docs ?? []).map((d) => normalizeVenue(d.id, d.data())))
      setBookmarks(await loadSavedBookmarks().catch(() => []))
    } catch (err) {
      console.error('Profile extra data error:', err)
    } finally {
      setLoadingExtra(false)
    }
  }, [user])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll()
    }, 0)
    return () => clearTimeout(t)
  }, [loadAll])

  const handleGiveVouch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !vouchTargetId) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const existing = vouches.find(
        (v) => v.voucher_id === user.uid && v.vouchee_id === vouchTargetId
      )
      if (existing) throw new Error('You have already vouched for this member.')

      const now = new Date().toISOString()
      await addDoc(collection(db, 'vouches'), {
        voucher_id: user.uid,
        vouchee_id: vouchTargetId,
        status: 'pending',
        vouch_message: vouchMessage.trim() || 'I know and trust this community member.',
        created_at: now,
      })
      setVouchTargetId('')
      setVouchMessage('')
      setNotice('Vouch sent! Once they accept it, it will count toward their Tier 2 verification.')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send vouch.')
    } finally {
      setBusy(false)
    }
  }

  const handleRespondVouch = async (vouch: Vouch, accept: boolean) => {
    if (!user) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await updateDoc(doc(db, 'vouches', vouch.id), {
        status: accept ? 'accepted' : 'rejected',
        resolved_at: new Date().toISOString(),
      })
      if (accept && vouch.vouchee_id === user.uid) {
        const promoted = await checkAndPromoteTier2(user.uid).catch(() => false)
        await refreshProfile()
        setNotice(
          promoted
            ? 'Vouch accepted! Congratulations — you have reached Tier 2 Community Poster status!'
            : 'Vouch accepted!'
        )
      } else {
        setNotice(accept ? 'Vouch accepted.' : 'Vouch declined.')
      }
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update vouch.')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmitVsc = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!vscForm.reference_number.trim() || !vscForm.issue_date || !vscForm.expiry_date) {
      setError('Please complete all VSC fields.')
      return
    }
    if (!vscForm.attested) {
      setError('Please confirm the attestation checkbox.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const now = new Date().toISOString()
      await setDoc(doc(db, 'vsc_submissions', user.uid), {
        user_id: user.uid,
        display_name: profile?.display_name ?? 'Community Member',
        reference_number: vscForm.reference_number.trim(),
        issuing_agency: vscForm.issuing_agency.trim(),
        issue_date: vscForm.issue_date,
        expiry_date: vscForm.expiry_date,
        attested: true,
        status: 'pending',
        admin_note: null,
        submitted_at: now,
        reviewed_at: null,
        reviewed_by: null,
      })

      await updateDoc(doc(db, 'profiles', user.uid), {
        vsc_status: 'pending',
        vsc_uploaded_at: now,
        updated_at: now,
      })

      await refreshProfile()
      await loadAll()
      setNotice('VSC submission received! An administrator will review and verify your status shortly.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit VSC.')
    } finally {
      setBusy(false)
    }
  }

  const handleHandshakeAction = async (
    hs: HandshakeRequest,
    action: 'accept' | 'decline'
  ) => {
    if (!user) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const now = new Date().toISOString()
      if (action === 'decline') {
        await updateDoc(doc(db, 'handshake_requests', hs.id), {
          status: 'declined',
          updated_at: now,
        })
        setNotice('Connection request declined.')
        await loadAll()
        return
      }

      // Fetch user's private contact doc (or fallback to auth email)
      const privateSnap = await getDoc(doc(db, 'profiles', user.uid, 'private', 'contact')).catch(() => null)
      const priv = privateSnap?.exists() ? privateSnap.data() : {}
      await setDoc(doc(db, 'handshake_requests', hs.id, 'contacts', user.uid), {
        display_name: profile?.display_name ?? user.displayName ?? 'Community Member',
        phone: typeof priv.phone === 'string' ? priv.phone : null,
        email: typeof priv.email === 'string' ? priv.email : (user.email ?? null),
        preferred_method: typeof priv.preferred_method === 'string' ? priv.preferred_method : 'email',
        updated_at: now,
      })

      const isRequester = hs.requester_id === user.uid
      const updates: Record<string, unknown> = { updated_at: now }
      if (isRequester) {
        updates.requester_accepted_at = now
        updates.status = hs.responder_accepted_at ? 'unlocked' : 'accepted_by_one'
        if (hs.responder_accepted_at) updates.unlocked_at = now
      } else {
        updates.responder_accepted_at = now
        updates.status = hs.requester_accepted_at ? 'unlocked' : 'accepted_by_one'
        if (hs.requester_accepted_at) updates.unlocked_at = now
      }
      await updateDoc(doc(db, 'handshake_requests', hs.id), updates)
      setNotice('Accepted! Contact details are unlocked when both sides accept.')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update connection request.')
    } finally {
      setBusy(false)
    }
  }

  if (!user || !profile) {
    return (
      <div className="max-w-5xl mx-auto py-12 px-4 md:px-8">
        <Skeleton className="h-10 w-48 mb-6" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    )
  }

  const receivedVouches = vouches.filter((v) => v.vouchee_id === user.uid)
  const acceptedVouchCount = receivedVouches.filter((v) => v.status === 'accepted').length
  const sentVouches = vouches.filter((v) => v.voucher_id === user.uid)
  const pendingActionHandshakes = handshakes.filter(
    (h) =>
      (h.status === 'requested' || h.status === 'accepted_by_one') &&
      ((h.responder_id === user.uid && !h.responder_accepted_at) ||
        (h.requester_id === user.uid && !h.requester_accepted_at))
  ).length

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-bold text-3xl text-text">{t('profile.title')}</h1>
          <p className="text-text-muted mt-1">
            {t('profile.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {profile.vsc_status === 'approved' ? (
            <VscBadge />
          ) : (
            <Badge variant={profile.tier === 'tier2_poster' ? 'orange' : 'teal'}>
              {getTierLabel(profile.tier)}
            </Badge>
          )}
          {profile.is_admin && (
            <Link href="/admin" className="btn-secondary text-sm py-2 px-3">
              <ShieldAlert className="w-4 h-4" />
              Admin Dashboard
            </Link>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-white/[0.12]">
        {[
          { id: 'settings' as const, label: t('profile.tab_settings'), icon: UserCheck },
          { id: 'trust' as const, label: t('profile.tab_trust'), icon: ShieldCheck },
          {
            id: 'connections' as const,
            label: `${t('profile.tab_connections')}${pendingActionHandshakes > 0 ? ` (${pendingActionHandshakes})` : ''}`,
            icon: Handshake,
          },
          { id: 'listings' as const, label: `${t('profile.tab_listings')} & Saved`, icon: Briefcase },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === id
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

      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <ProfileForm
              userId={user.uid}
              initialData={{
                display_name: profile.display_name,
                halton_town: profile.halton_town ?? 'Milton',
                location_label: profile.location_label ?? '',
                availability: profile.availability,
                emergency_note: profile.emergency_note ?? '',
                languages: profile.languages,
                bio: profile.bio ?? '',
              }}
              onSaved={async () => {
                await refreshProfile()
              }}
            />
          </div>
          <div className="space-y-6">
            <Card className="p-6 bg-primary/5 border-primary/20">
              <h3 className="font-semibold text-text mb-2">Community Guidelines</h3>
              <p className="text-sm text-text-muted leading-relaxed">
                Keep your display name recognizable to fellow members. Never share exact home
                addresses or children&apos;s names on public profiles. Private phone and email details
                are only revealed through mutual Two-Way Handshakes.
              </p>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'trust' && (
        <div className="space-y-8">
          {/* Tier Progress */}
          <Card className="p-6">
            <h2 className="font-heading font-bold text-xl text-text mb-4">
              Your Trust Tier Progress
            </h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {[
                {
                  tier: 'Tier 1',
                  title: 'Verified Member',
                  done: true,
                  desc: 'Account verified & able to browse all directories.',
                },
                {
                  tier: 'Tier 2',
                  title: 'Community Poster',
                  done: profile.tier === 'tier2_poster' || profile.tier === 'tier3_childcare',
                  desc: `${Math.min(acceptedVouchCount, 2)} of 2 accepted peer vouches.`,
                },
                {
                  tier: 'Tier 3',
                  title: 'VSC Verified',
                  done: profile.vsc_status === 'approved',
                  desc: 'HRPS Vulnerable Sector Check approved by admin.',
                },
              ].map((step) => (
                <div
                  key={step.tier}
                  className={`p-4 rounded-xl border ${
                    step.done
                      ? 'bg-success-light border-success/30'
                      : 'bg-bg border-white/[0.12]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold uppercase text-secondary">{step.tier}</span>
                    {step.done ? (
                      <CheckCircle className="w-5 h-5 text-success" />
                    ) : (
                      <Clock className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                  <div className="font-semibold text-text">{step.title}</div>
                  <p className="text-xs text-text-muted mt-1">{step.desc}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* Peer Vouching */}
          <Card className="p-6 space-y-6">
            <div>
              <h2 className="font-heading font-bold text-xl text-text flex items-center gap-2">
                <Users className="w-5 h-5 text-secondary" />
                Peer Vouching ({Math.min(acceptedVouchCount, 2)} of 2 received)
              </h2>
              <p className="text-sm text-text-muted mt-1">
                Vouch for community members you know personally to help them reach Tier 2 status.
              </p>
            </div>

            {receivedVouches.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-text mb-2">Vouches You Received</h3>
                <div className="space-y-2">
                  {receivedVouches.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-bg border border-white/[0.08]"
                    >
                      <div>
                        <div className="font-medium text-sm text-text">{v.voucher_name}</div>
                        <div className="text-xs text-text-muted">{v.vouch_message}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {v.status === 'pending' ? (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={busy}
                              onClick={() => void handleRespondVouch(v, true)}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => void handleRespondVouch(v, false)}
                            >
                              Decline
                            </Button>
                          </>
                        ) : (
                          <Badge variant={v.status === 'accepted' ? 'green' : 'gray'}>
                            {v.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleGiveVouch} className="pt-4 border-t border-white/[0.08] space-y-3">
              <h3 className="text-sm font-semibold text-text">Vouch for a Member</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <select
                  className="input"
                  value={vouchTargetId}
                  onChange={(e) => setVouchTargetId(e.target.value)}
                  required
                >
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name} ({m.halton_town || 'Halton'})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={300}
                  className="input"
                  placeholder="Optional note (how you know them)"
                  value={vouchMessage}
                  onChange={(e) => setVouchMessage(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" size="sm" loading={busy}>
                Send Vouch
              </Button>
            </form>

            {sentVouches.length > 0 && (
              <div className="pt-4 border-t border-white/[0.08]">
                <h3 className="text-xs font-semibold uppercase text-text-muted mb-2">
                  Vouches You Sent ({sentVouches.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {sentVouches.map((v) => (
                    <Badge key={v.id} variant={v.status === 'accepted' ? 'green' : 'gray'}>
                      {v.vouchee_name} — {v.status}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Tier 3 VSC Submission */}
          <Card id="vsc" className="p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="font-heading font-bold text-xl text-text flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-success" />
                  Tier 3 — Vulnerable Sector Check (VSC)
                </h2>
                <p className="text-sm text-text-muted mt-1">
                  Submit your HRPS (or municipal police) VSC reference details for private admin verification.
                </p>
              </div>
              {profile.vsc_status === 'approved' ? (
                <VscBadge />
              ) : profile.vsc_status === 'pending' ? (
                <Badge variant="orange">Under Review</Badge>
              ) : profile.vsc_status === 'rejected' ? (
                <Badge variant="red">Rejected</Badge>
              ) : null}
            </div>

            {vscSub?.status === 'approved' ? (
              <div className="rounded-lg bg-success-light border border-success/30 p-4 text-sm text-success-dark">
                <strong>Verified!</strong> Reference #{vscSub.reference_number} ({vscSub.issuing_agency}).
                Valid until {formatShortDate(vscSub.expiry_date)}.
              </div>
            ) : vscSub?.status === 'pending' ? (
              <div className="rounded-lg bg-primary-50 border border-primary-200 p-4 text-sm text-primary-dark">
                <strong>Pending Admin Review:</strong> Reference #{vscSub.reference_number} submitted on{' '}
                {formatShortDate(vscSub.submitted_at)}. An admin will review and approve it shortly.
              </div>
            ) : (
              <form onSubmit={handleSubmitVsc} className="space-y-4">
                {vscSub?.status === 'rejected' && vscSub.admin_note && (
                  <div className="rounded-lg bg-danger/10 border border-danger/20 p-3 text-sm text-danger">
                    <strong>Previous submission note:</strong> {vscSub.admin_note}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="vsc-ref" className="block text-sm font-semibold text-text mb-1">
                      Certificate / Reference Number
                    </label>
                    <input
                      id="vsc-ref"
                      type="text"
                      className="input"
                      placeholder="e.g. HRPS-2026-XXXXXX"
                      value={vscForm.reference_number}
                      onChange={(e) => setVscForm((p) => ({ ...p, reference_number: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="vsc-agency" className="block text-sm font-semibold text-text mb-1">
                      Issuing Police Agency
                    </label>
                    <input
                      id="vsc-agency"
                      type="text"
                      className="input"
                      value={vscForm.issuing_agency}
                      onChange={(e) => setVscForm((p) => ({ ...p, issuing_agency: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="vsc-issue" className="block text-sm font-semibold text-text mb-1">
                      Issue Date
                    </label>
                    <input
                      id="vsc-issue"
                      type="date"
                      className="input"
                      value={vscForm.issue_date}
                      onChange={(e) => setVscForm((p) => ({ ...p, issue_date: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="vsc-expiry" className="block text-sm font-semibold text-text mb-1">
                      Expiry Date (typically 1 year)
                    </label>
                    <input
                      id="vsc-expiry"
                      type="date"
                      className="input"
                      value={vscForm.expiry_date}
                      onChange={(e) => setVscForm((p) => ({ ...p, expiry_date: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <label className="flex items-start gap-2 text-sm text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vscForm.attested}
                    onChange={(e) => setVscForm((p) => ({ ...p, attested: e.target.checked }))}
                    className="w-4 h-4 accent-success mt-1 rounded"
                  />
                  <span>
                    I attest that the reference number above belongs to my valid, clear Vulnerable Sector Check and may be verified by TFC administrators.
                  </span>
                </label>
                <Button type="submit" variant="primary" loading={busy}>
                  Submit for Tier 3 Verification
                </Button>
              </form>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'connections' && (
        <div className="space-y-4">
          {loadingExtra ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : handshakes.length === 0 ? (
            <Card className="p-10 text-center text-text-muted">
              <Handshake className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="font-semibold text-text">No connection requests yet</p>
              <p className="text-sm mt-1">
                When you connect with a tradesperson, childcare provider, or bus buddy, your Two-Way Handshakes appear here.
              </p>
            </Card>
          ) : (
            handshakes.map((hs) => {
              const isRequester = hs.requester_id === user.uid
              const needsMyAction =
                (hs.status === 'requested' || hs.status === 'accepted_by_one') &&
                ((isRequester && !hs.requester_accepted_at) ||
                  (!isRequester && !hs.responder_accepted_at))

              return (
                <Card key={hs.id} className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-heading font-bold text-text">{hs.other_name}</span>
                        <Badge variant="teal">{hs.context_type.replace('_', ' ')}</Badge>
                        <Badge
                          variant={
                            hs.status === 'unlocked'
                              ? 'green'
                              : hs.status === 'declined'
                                ? 'red'
                                : 'orange'
                          }
                        >
                          {hs.status === 'unlocked'
                            ? 'Unlocked'
                            : hs.status === 'declined'
                              ? 'Declined'
                              : 'Pending'}
                        </Badge>
                      </div>
                      {hs.context_label && (
                        <p className="text-sm text-text-muted mt-0.5">{hs.context_label}</p>
                      )}
                      {hs.requester_message && (
                        <p className="text-sm text-text mt-2 italic">
                          &ldquo;{hs.requester_message}&rdquo;
                        </p>
                      )}
                      <p className="text-xs text-text-muted mt-2">
                        Created {formatShortDate(hs.created_at)}
                      </p>
                    </div>

                    {needsMyAction && (
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={busy}
                          leftIcon={<CheckCircle className="w-4 h-4" />}
                          onClick={() => void handleHandshakeAction(hs, 'accept')}
                        >
                          Accept &amp; Share
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleHandshakeAction(hs, 'decline')}
                        >
                          <XCircle className="w-4 h-4 text-danger" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {hs.status === 'unlocked' && hs.unlocked_contact && (
                    <div className="mt-4 pt-3 border-t border-white/[0.08] flex flex-wrap gap-4 text-sm bg-success-light rounded-lg p-3">
                      {hs.unlocked_contact.phone && (
                        <a href={`tel:${hs.unlocked_contact.phone}`} className="inline-flex items-center gap-1.5 text-success-dark font-medium">
                          <Phone className="w-4 h-4" />
                          {hs.unlocked_contact.phone}
                        </a>
                      )}
                      {hs.unlocked_contact.email && (
                        <a href={`mailto:${hs.unlocked_contact.email}`} className="inline-flex items-center gap-1.5 text-success-dark font-medium">
                          <Mail className="w-4 h-4" />
                          {hs.unlocked_contact.email}
                        </a>
                      )}
                      {hs.unlocked_contact.preferred_method && (
                        <Badge variant="green">Prefers {hs.unlocked_contact.preferred_method}</Badge>
                      )}
                    </div>
                  )}
                </Card>
              )
            })
          )}
        </div>
      )}

      {activeTab === 'listings' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-heading font-bold text-text">Trades ({myTrades.length})</h3>
                <Link href="/directory/new" className="text-xs font-semibold text-secondary hover:underline">
                  + Add
                </Link>
              </div>
              {myTrades.length === 0 ? (
                <p className="text-sm text-text-muted">No trade listings yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {myTrades.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2">
                      <Link href={`/directory/${t.id}`} className="truncate font-medium hover:underline">
                        {t.business_name || t.category}
                      </Link>
                      <Badge variant={t.is_active ? 'green' : 'gray'}>
                        {t.is_active ? 'Active' : 'Paused'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-heading font-bold text-text">Childcare ({myChildcare.length})</h3>
                <Link href="/childcare/new" className="text-xs font-semibold text-secondary hover:underline">
                  + Add
                </Link>
              </div>
              {myChildcare.length === 0 ? (
                <p className="text-sm text-text-muted">No childcare listings yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {myChildcare.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <Link href={`/childcare/${c.id}`} className="truncate font-medium hover:underline">
                        {c.provider_type}
                      </Link>
                      <Badge variant={c.vsc_verified ? 'gold' : 'gray'}>
                        {c.vsc_verified ? 'VSC' : 'Standard'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-heading font-bold text-text">Venues ({myVenues.length})</h3>
                <Link href="/venues/new" className="text-xs font-semibold text-secondary hover:underline">
                  + Suggest
                </Link>
              </div>
              {myVenues.length === 0 ? (
                <p className="text-sm text-text-muted">No venues submitted yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {myVenues.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-2">
                      <Link href={`/venues/${v.id}`} className="truncate font-medium hover:underline">
                        {v.name}
                      </Link>
                      <Badge variant={v.admin_verified ? 'green' : 'orange'}>
                        {v.admin_verified ? 'Verified' : 'Pending'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Saved Bookmarks */}
          <Card className="p-5">
            <h3 className="font-heading font-bold text-text flex items-center gap-2 mb-3">
              <Bookmark className="w-4 h-4 text-secondary" />
              Saved Bookmarks ({bookmarks.length})
            </h3>
            {bookmarks.length === 0 ? (
              <p className="text-sm text-text-muted">
                Tap &ldquo;Save&rdquo; on any tradesperson, venue, or childcare provider to bookmark them here for quick access (even offline).
              </p>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {bookmarks.map((b) => (
                  <li key={`${b.type}-${b.id}`} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={b.href} className="font-medium text-sm text-text hover:text-secondary hover:underline block truncate">
                        {b.title}
                      </Link>
                      {b.subtitle && <span className="text-xs text-text-muted">{b.subtitle}</span>}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge variant="teal">{b.type}</Badge>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = await removeSavedBookmark(b.type, b.id)
                          setBookmarks(next)
                        }}
                        className="p-1 text-text-muted hover:text-danger cursor-pointer"
                        aria-label={`Remove ${b.title} from bookmarks`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
