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
  Clock,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  History,
  Bus,
  CheckCircle,
  XCircle,
  X,
  Search,
  Trash2,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { useT } from '@/lib/i18n/LanguageContext'
import { formatShortDate, recalculateCoopBalances } from '@/lib/firebase/firestore-helpers'
import { enqueueSyncAction } from '@/lib/db/offline'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton } from '@/components/ui/index'
import HandshakeButton from '@/components/shared/HandshakeButton'
import {
  SCHOOL_BOARDS,
  WEEK_DAYS,
  normalizeCoopEntry,
  normalizeProfile,
  normalizeTimestamp,
  type BusBuddyMatch,
  type CoopLedgerEntry,
  type CoopTransactionType,
  type SchoolBoard,
  type UserProfile,
} from '@/lib/types/domain'

export default function CoopClient() {
  const { user, profile } = useAuth()
  const { t } = useT()
  const [activeTab, setActiveTab] = useState<'banking' | 'bus'>('banking')

  // Time banking state
  const [ledger, setLedger] = useState<CoopLedgerEntry[]>([])
  const [members, setMembers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [logModalOpen, setLogModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [txForm, setTxForm] = useState({
    counterpart_id: '',
    transaction_type: 'credit' as CoopTransactionType,
    hours: '2',
    session_date: new Date().toISOString().slice(0, 10),
    description: '',
  })

  // Bus Buddy state
  const [busMatches, setBusMatches] = useState<BusBuddyMatch[]>([])
  const [busModalOpen, setBusModalOpen] = useState(false)
  const [busFilterBoard, setBusFilterBoard] = useState('')
  const [busSearch, setBusSearch] = useState('')
  const [busForm, setBusForm] = useState({
    school_board: 'HDSB' as SchoolBoard,
    school_name: '',
    pickup_zone_label: '',
    days_matched: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as string[],
    notes: '',
  })

  const loadData = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const [profilesSnap, asParentSnap, asCounterpartSnap, busSnap] = await Promise.all([
        getDocs(query(collection(db, 'profiles'), where('is_suspended', '==', false))).catch(() => null),
        getDocs(query(collection(db, 'coop_ledger'), where('parent_id', '==', user.uid))),
        getDocs(query(collection(db, 'coop_ledger'), where('counterpart_id', '==', user.uid))),
        getDocs(query(collection(db, 'bus_buddy_matches'), where('is_active', '==', true))).catch(() => null),
      ])

      const profileList: UserProfile[] = profilesSnap
        ? profilesSnap.docs.map((d) => normalizeProfile(d.id, d.data()))
        : []
      setMembers(profileList.filter((p) => p.id !== user.uid && !p.is_suspended))

      const nameMap = new Map(profileList.map((p) => [p.id, p.display_name]))

      const seen = new Set<string>()
      const entries: CoopLedgerEntry[] = []
      for (const d of [...asParentSnap.docs, ...asCounterpartSnap.docs]) {
        if (seen.has(d.id)) continue
        seen.add(d.id)
        const base = normalizeCoopEntry(d.id, d.data())
        entries.push({
          ...base,
          parent: { display_name: nameMap.get(base.parent_id) ?? 'Community Parent' },
          counterpart: { display_name: nameMap.get(base.counterpart_id) ?? 'Community Parent' },
        })
      }
      entries.sort((a, b) => (b.session_date || '').localeCompare(a.session_date || ''))
      setLedger(entries)

      if (busSnap) {
        const list: BusBuddyMatch[] = busSnap.docs
          .map((d) => {
            const data = d.data()
            return {
              id: d.id,
              parent_a_id: String(data.parent_a_id ?? ''),
              parent_b_id: typeof data.parent_b_id === 'string' ? data.parent_b_id : null,
              parent_name: nameMap.get(String(data.parent_a_id ?? '')) ?? 'Community Parent',
              school_board: (data.school_board ?? 'HDSB') as SchoolBoard,
              school_name: String(data.school_name ?? ''),
              pickup_zone_label: String(data.pickup_zone_label ?? ''),
              days_matched: Array.isArray(data.days_matched) ? data.days_matched.map(String) : [],
              notes: typeof data.notes === 'string' ? data.notes : null,
              is_active: data.is_active !== false,
              created_at: normalizeTimestamp(data.created_at),
            }
          })
          .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
        setBusMatches(list)
      }
    } catch (err) {
      console.error('Failed to load co-op data:', err)
      setError('Could not load co-op data. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData()
    }, 0)
    return () => clearTimeout(t)
  }, [loadData])

  const balanceStats = useMemo(() => {
    if (!user) return { balance: 0, earned: 0, spent: 0 }
    let earned = 0
    let spent = 0
    for (const entry of ledger) {
      if (entry.declined || !entry.confirmed_by_parent || !entry.confirmed_by_counterpart) continue
      if (entry.parent_id === user.uid) {
        if (entry.transaction_type === 'credit') earned += entry.hours
        else spent += entry.hours
      } else if (entry.counterpart_id === user.uid) {
        if (entry.transaction_type === 'credit') spent += entry.hours
        else earned += entry.hours
      }
    }
    return {
      earned: Number(earned.toFixed(1)),
      spent: Number(spent.toFixed(1)),
      balance: Number((earned - spent).toFixed(1)),
    }
  }, [ledger, user])

  const handleLogHours = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSubmitting(true)
    setError(null)
    setNotice(null)

    try {
      const hoursNum = Number(txForm.hours)
      if (!txForm.counterpart_id) throw new Error('Please choose another parent.')
      if (Number.isNaN(hoursNum) || hoursNum <= 0 || hoursNum > 24) {
        throw new Error('Hours must be between 0.5 and 24.')
      }

      const payload = {
        counterpart_id: txForm.counterpart_id,
        transaction_type: txForm.transaction_type,
        hours: hoursNum,
        session_date: txForm.session_date,
        description: txForm.description.trim() || 'Childcare exchange',
        confirmed_by_parent: true,
        confirmed_by_counterpart: false,
      }

      if (!navigator.onLine) {
        await enqueueSyncAction('coop_log', payload)
        setNotice('Saved offline. Your hours entry will sync when you reconnect.')
        setLogModalOpen(false)
        return
      }

      const now = new Date().toISOString()
      await addDoc(collection(db, 'coop_ledger'), {
        parent_id: user.uid,
        ...payload,
        declined: false,
        created_at: now,
        updated_at: now,
      })

      setLogModalOpen(false)
      setTxForm({
        counterpart_id: '',
        transaction_type: 'credit',
        hours: '2',
        session_date: new Date().toISOString().slice(0, 10),
        description: '',
      })
      setNotice('Hours logged! Waiting for the other parent to confirm.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log hours.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmEntry = async (entry: CoopLedgerEntry, accept: boolean) => {
    if (!user) return
    setActionId(entry.id)
    setError(null)
    try {
      const now = new Date().toISOString()
      await updateDoc(doc(db, 'coop_ledger', entry.id), {
        confirmed_by_counterpart: accept,
        declined: !accept,
        updated_at: now,
      })
      if (accept) {
        await Promise.all([
          recalculateCoopBalances(entry.parent_id).catch(() => {}),
          recalculateCoopBalances(entry.counterpart_id).catch(() => {}),
        ])
        setNotice('Exchange confirmed and balances updated!')
      } else {
        setNotice('Exchange declined.')
      }
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update entry.')
    } finally {
      setActionId(null)
    }
  }

  const handlePostBusBuddy = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!busForm.school_name.trim() || !busForm.pickup_zone_label.trim()) {
      setError('Please enter both school name and approximate pickup zone.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const now = new Date().toISOString()
      await addDoc(collection(db, 'bus_buddy_matches'), {
        parent_a_id: user.uid,
        parent_name: profile?.display_name ?? 'Community Parent',
        school_board: busForm.school_board,
        school_name: busForm.school_name.trim(),
        pickup_zone_label: busForm.pickup_zone_label.trim(),
        days_matched: busForm.days_matched,
        notes: busForm.notes.trim() || null,
        is_active: true,
        created_at: now,
        updated_at: now,
      })
      setBusModalOpen(false)
      setBusForm({
        school_board: 'HDSB',
        school_name: '',
        pickup_zone_label: '',
        days_matched: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        notes: '',
      })
      setNotice('School Bus Buddy post published!')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post Bus Buddy request.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemoveBusBuddy = async (matchId: string) => {
    setActionId(matchId)
    try {
      await updateDoc(doc(db, 'bus_buddy_matches', matchId), {
        is_active: false,
        updated_at: new Date().toISOString(),
      })
      setBusMatches((prev) => prev.filter((m) => m.id !== matchId))
    } finally {
      setActionId(null)
    }
  }

  const filteredBus = useMemo(() => {
    const q = busSearch.trim().toLowerCase()
    return busMatches.filter((m) => {
      if (busFilterBoard && m.school_board !== busFilterBoard) return false
      if (q) {
        const hay = `${m.school_name} ${m.pickup_zone_label} ${m.notes ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [busFilterBoard, busMatches, busSearch])

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="section-title flex items-center gap-3">
            <Clock className="w-7 h-7 text-secondary" aria-hidden="true" />
            {t('coop.title')}
          </h1>
          <p className="section-subtitle">
            {t('coop.subtitle')}
          </p>
        </div>

        {activeTab === 'banking' ? (
          <Button
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setLogModalOpen(true)}
          >
            {t('coop.log_hours')}
          </Button>
        ) : (
          <Button
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setBusModalOpen(true)}
          >
            {t('coop.find_buddy')}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-8 border-b border-white/[0.12]">
        <button
          type="button"
          onClick={() => setActiveTab('banking')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'banking'
              ? 'border-secondary text-secondary'
              : 'border-transparent text-text-muted hover:text-text'
          }`}
        >
          <Clock className="w-4 h-4" />
          Time Banking
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('bus')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'bus'
              ? 'border-secondary text-secondary'
              : 'border-transparent text-text-muted hover:text-text'
          }`}
        >
          <Bus className="w-4 h-4" />
          School Bus Buddy ({busMatches.length})
        </button>
      </div>

      {error && (
        <div role="alert" className="mb-6 bg-danger/10 border border-danger/20 text-danger px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-6 bg-success/10 border border-success/20 text-success-dark px-4 py-3 rounded-lg text-sm">
          {notice}
        </div>
      )}

      {activeTab === 'banking' ? (
        <>
          {/* Balance Cards */}
          <div className="grid gap-4 sm:grid-cols-3 mb-10">
            <Card className="p-6 bg-gradient-teal text-white shadow-glow-teal border-none">
              <p className="text-white/80 text-sm font-medium mb-1">Current Balance</p>
              <div className="flex items-end gap-2">
                <span className="text-4xl font-heading font-bold">{balanceStats.balance}</span>
                <span className="text-white/80 pb-1">hrs</span>
              </div>
            </Card>
            <Card className="p-6 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-success mb-1">
                <ArrowUpRight className="w-4 h-4" />
                <span className="text-sm font-medium text-text-muted">Hours Earned</span>
              </div>
              <div className="text-2xl font-bold text-text">
                {balanceStats.earned} <span className="text-sm font-normal text-text-muted">hrs</span>
              </div>
            </Card>
            <Card className="p-6 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-danger mb-1">
                <ArrowDownRight className="w-4 h-4" />
                <span className="text-sm font-medium text-text-muted">Hours Spent</span>
              </div>
              <div className="text-2xl font-bold text-text">
                {balanceStats.spent} <span className="text-sm font-normal text-text-muted">hrs</span>
              </div>
            </Card>
          </div>

          <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-secondary" />
            Recent Transactions
          </h2>

          {loading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : ledger.length === 0 ? (
            <Card className="p-10 text-center">
              <Clock className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="font-semibold text-text">No transactions yet</p>
              <p className="text-sm text-text-muted mt-1 mb-4">
                When you exchange childcare hours with another parent, log them here for mutual confirmation.
              </p>
              <Button variant="outline" size="sm" onClick={() => setLogModalOpen(true)}>
                Log Your First Exchange
              </Button>
            </Card>
          ) : (
            <div className="bg-surface border border-white/[0.08] rounded-xl shadow-sm overflow-hidden">
              <ul className="divide-y divide-white/[0.07]" role="list">
                {ledger.map((entry) => {
                  const isParent = user?.uid === entry.parent_id
                  const isCreditForMe = isParent
                    ? entry.transaction_type === 'credit'
                    : entry.transaction_type === 'debit'
                  const otherName = isParent
                    ? entry.counterpart?.display_name || 'Unknown Parent'
                    : entry.parent?.display_name || 'Unknown Parent'
                  const isConfirmed = entry.confirmed_by_parent && entry.confirmed_by_counterpart
                  const needsMyConfirm = !isParent && !entry.confirmed_by_counterpart && !entry.declined

                  return (
                    <li
                      key={entry.id}
                      className="p-4 sm:px-6 hover:bg-bg transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                            entry.declined
                              ? 'bg-white/[0.06] text-gray-400'
                              : isCreditForMe
                                ? 'bg-success/10 text-success'
                                : 'bg-danger/10 text-danger'
                          }`}
                        >
                          {isCreditForMe ? (
                            <ArrowUpRight className="w-5 h-5" />
                          ) : (
                            <ArrowDownRight className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-text text-sm sm:text-base">
                            {isCreditForMe ? 'Earned from' : 'Spent with'} {otherName}
                          </p>
                          <p className="text-xs sm:text-sm text-text-muted">
                            {entry.description || 'Childcare exchange'}
                          </p>
                          <div className="flex items-center flex-wrap gap-2 mt-1">
                            <span className="text-xs text-text-muted">
                              {formatShortDate(entry.session_date)}
                            </span>
                            {entry.declined ? (
                              <Badge variant="red">Declined</Badge>
                            ) : isConfirmed ? (
                              <Badge variant="green" icon={<CheckCircle className="w-3 h-3" />}>
                                Confirmed
                              </Badge>
                            ) : (
                              <Badge variant="orange">Pending Confirmation</Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center">
                        {needsMyConfirm && (
                          <div className="flex gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={actionId === entry.id}
                              leftIcon={<CheckCircle className="w-3.5 h-3.5" />}
                              onClick={() => void handleConfirmEntry(entry, true)}
                            >
                              Confirm
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={actionId === entry.id}
                              onClick={() => void handleConfirmEntry(entry, false)}
                            >
                              <XCircle className="w-4 h-4 text-danger" />
                            </Button>
                          </div>
                        )}
                        <div
                          className={`font-mono font-bold text-lg whitespace-nowrap ${
                            entry.declined
                              ? 'text-gray-400 line-through'
                              : isCreditForMe
                                ? 'text-success'
                                : 'text-danger'
                          }`}
                        >
                          {isCreditForMe ? '+' : '-'}
                          {entry.hours}h
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {/* Filters */}
          <div className="bg-surface border border-white/[0.08] rounded-xl shadow-card p-4 grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
              <input
                id="bus-search"
                name="bus_q"
                type="search"
                className="input pl-9"
                placeholder="Search school name or neighbourhood..."
                value={busSearch}
                onChange={(e) => setBusSearch(e.target.value)}
                aria-label="Search school bus buddy listings"
              />
            </div>
            <select
              id="bus-board-filter"
              name="school_board"
              className="input"
              value={busFilterBoard}
              onChange={(e) => setBusFilterBoard(e.target.value)}
              aria-label="Filter by school board"
            >
              <option value="">All School Boards</option>
              {SCHOOL_BOARDS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.value}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : filteredBus.length === 0 ? (
            <Card className="p-10 text-center">
              <Bus className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="font-semibold text-text">No Bus Buddy listings yet</p>
              <p className="text-sm text-text-muted mt-1 mb-4">
                Post your school and approximate pickup intersection to find nearby carpool or bus stop buddies.
              </p>
              <Button variant="outline" size="sm" onClick={() => setBusModalOpen(true)}>
                Post a Request
              </Button>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 gap-5">
              {filteredBus.map((match) => (
                <Card key={match.id} className="p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="teal">{match.school_board}</Badge>
                        <span className="text-xs text-text-muted">by {match.parent_name}</span>
                      </div>
                      <h3 className="font-heading font-bold text-lg text-text">
                        {match.school_name}
                      </h3>
                      <p className="text-sm text-text-muted">
                        Pickup zone: {match.pickup_zone_label}
                      </p>
                    </div>
                    {user?.uid === match.parent_a_id && (
                      <button
                        type="button"
                        disabled={actionId === match.id}
                        onClick={() => void handleRemoveBusBuddy(match.id)}
                        className="text-text-muted hover:text-danger p-1 cursor-pointer"
                        title="Remove listing"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {match.days_matched.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {match.days_matched.map((d) => (
                        <Badge key={d} variant="gray">
                          {d}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {match.notes && (
                    <p className="text-sm text-text-muted">{match.notes}</p>
                  )}

                  <div className="pt-3 mt-auto border-t border-white/[0.08]">
                    <HandshakeButton
                      responderId={match.parent_a_id}
                      responderName={match.parent_name || 'Parent'}
                      contextType="bus_buddy"
                      contextId={match.id}
                      contextLabel={`Bus Buddy: ${match.school_name}`}
                      compact
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Log Hours Modal */}
      {logModalOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Log Co-op Hours"
        >
          <div className="bg-surface rounded-xl shadow-elevated max-w-md w-full overflow-hidden">
            <div className="bg-gradient-teal px-5 py-4 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-lg text-white">Log Childcare Exchange</h3>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                className="p-1 rounded hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLogHours} className="p-5 space-y-4">
              <div>
                <label htmlFor="coop-type" className="block text-sm font-semibold text-text mb-1">
                  Exchange Type
                </label>
                <select
                  id="coop-type"
                  className="input"
                  value={txForm.transaction_type}
                  onChange={(e) =>
                    setTxForm((p) => ({
                      ...p,
                      transaction_type: e.target.value as CoopTransactionType,
                    }))
                  }
                >
                  <option value="credit">I hosted / provided care (+ earn hours)</option>
                  <option value="debit">I received care (- spend hours)</option>
                </select>
              </div>
              <div>
                <label htmlFor="coop-counterpart" className="block text-sm font-semibold text-text mb-1">
                  With Which Parent?
                </label>
                <select
                  id="coop-counterpart"
                  className="input"
                  value={txForm.counterpart_id}
                  onChange={(e) => setTxForm((p) => ({ ...p, counterpart_id: e.target.value }))}
                  required
                >
                  <option value="">Select a community member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name} ({m.halton_town || 'Halton'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="coop-hours" className="block text-sm font-semibold text-text mb-1">
                    Hours
                  </label>
                  <input
                    id="coop-hours"
                    type="number"
                    min="0.5"
                    max="24"
                    step="0.5"
                    className="input"
                    value={txForm.hours}
                    onChange={(e) => setTxForm((p) => ({ ...p, hours: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="coop-date" className="block text-sm font-semibold text-text mb-1">
                    Session Date
                  </label>
                  <input
                    id="coop-date"
                    type="date"
                    className="input"
                    value={txForm.session_date}
                    onChange={(e) => setTxForm((p) => ({ ...p, session_date: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div>
                <label htmlFor="coop-desc" className="block text-sm font-semibold text-text mb-1">
                  Notes (optional)
                </label>
                <input
                  id="coop-desc"
                  type="text"
                  maxLength={500}
                  className="input"
                  placeholder="e.g. Saturday evening babysitting swap"
                  value={txForm.description}
                  onChange={(e) => setTxForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
                <Button type="button" variant="outline" size="sm" onClick={() => setLogModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={submitting}>
                  Save Entry
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bus Buddy Modal */}
      {busModalOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Post School Bus Buddy Request"
        >
          <div className="bg-surface rounded-xl shadow-elevated max-w-md w-full overflow-hidden">
            <div className="bg-gradient-teal px-5 py-4 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-lg text-white">Post Bus Buddy Request</h3>
              <button
                type="button"
                onClick={() => setBusModalOpen(false)}
                className="p-1 rounded hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePostBusBuddy} className="p-5 space-y-4">
              <div>
                <label htmlFor="bus-board" className="block text-sm font-semibold text-text mb-1">
                  School Board
                </label>
                <select
                  id="bus-board"
                  className="input"
                  value={busForm.school_board}
                  onChange={(e) =>
                    setBusForm((p) => ({ ...p, school_board: e.target.value as SchoolBoard }))
                  }
                >
                  {SCHOOL_BOARDS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bus-school" className="block text-sm font-semibold text-text mb-1">
                  School Name
                </label>
                <input
                  id="bus-school"
                  type="text"
                  className="input"
                  placeholder="e.g. Tiger Jeet Singh Public School"
                  value={busForm.school_name}
                  onChange={(e) => setBusForm((p) => ({ ...p, school_name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label htmlFor="bus-zone" className="block text-sm font-semibold text-text mb-1">
                  Approximate Pickup Intersection
                </label>
                <input
                  id="bus-zone"
                  type="text"
                  className="input"
                  placeholder="e.g. Near Derry Rd & Thompson Rd, Milton"
                  value={busForm.pickup_zone_label}
                  onChange={(e) => setBusForm((p) => ({ ...p, pickup_zone_label: e.target.value }))}
                  required
                />
                <p className="text-xs text-text-muted mt-1">Never enter your exact home address.</p>
              </div>
              <div>
                <span className="block text-sm font-semibold text-text mb-1.5">Days</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS.slice(0, 5).map((day) => {
                    const active = busForm.days_matched.includes(day)
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setBusForm((p) => ({
                            ...p,
                            days_matched: active
                              ? p.days_matched.filter((d) => d !== day)
                              : [...p.days_matched, day],
                          }))
                        }
                        className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-secondary text-white border-secondary'
                            : 'bg-surface text-text-muted border-white/[0.12]'
                        }`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div>
                <label htmlFor="bus-notes" className="block text-sm font-semibold text-text mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="bus-notes"
                  rows={2}
                  maxLength={500}
                  className="input"
                  placeholder="Morning drop-off / afternoon pickup details (no children's names)"
                  value={busForm.notes}
                  onChange={(e) => setBusForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
                <Button type="button" variant="outline" size="sm" onClick={() => setBusModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={submitting}>
                  Publish
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
