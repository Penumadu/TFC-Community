'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { collection, deleteDoc, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import {
  ArrowLeft,
  Globe,
  Zap,
  ShieldCheck,
  MapPin,
  Clock,
  DollarSign,
  Award,
  Power,
  Pencil,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import Button from '@/components/ui/Button'
import { Badge, Card, Skeleton, StarRating, StatusDot, VouchedBadge } from '@/components/ui/index'
import HandshakeButton from '@/components/shared/HandshakeButton'
import ReviewSection from '@/components/shared/ReviewSection'
import SaveShareButtons from '@/components/shared/SaveShareButtons'
import { ProTipCard } from '@/components/directory/DirectoryClient'
import {
  HALTON_TOWNS,
  TRADE_CATEGORIES,
  formatCategoryLabel,
  normalizeProfile,
  normalizeTradesperson,
  type ProTip,
  type TradeCategory,
  type TradespersonWithProfile,
} from '@/lib/types/domain'

export default function TradespersonDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const { user, profile: myProfile } = useAuth()
  const { locale } = useLanguage()

  const [item, setItem] = useState<TradespersonWithProfile | null>(null)
  const [proTips, setProTips] = useState<ProTip[]>([])
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    business_name: '',
    category: 'plumber' as TradeCategory,
    description: '',
    service_area: [] as string[],
    years_experience: '',
    license_number: '',
    diagnostic_fee: '',
    hourly_rate: '',
    speaks_telugu: true,
    emergency_24_7: false,
    insurance_verified: false,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await getDoc(doc(db, 'tradespeople', id))
      if (!snap.exists()) {
        setItem(null)
        return
      }
      const base = normalizeTradesperson(snap.id, snap.data())
      let p = null
      if (base.profile_id) {
        const pSnap = await getDoc(doc(db, 'profiles', base.profile_id)).catch(() => null)
        if (pSnap?.exists()) p = normalizeProfile(pSnap.id, pSnap.data())
      }
      setItem({
        ...base,
        profiles: {
          id: p?.id ?? base.profile_id,
          display_name: p?.display_name ?? 'Community Tradesperson',
          location_label: p?.location_label ?? null,
          halton_town: p?.halton_town ?? null,
          avatar_url: p?.avatar_url ?? null,
          availability: p?.availability ?? 'offline',
          emergency_note: p?.emergency_note ?? null,
          tier: p?.tier,
        },
      })

      const tipsSnap = await getDocs(
        query(collection(db, 'pro_tips'), where('is_active', '==', true))
      ).catch(() => null)
      if (tipsSnap) {
        setProTips(
          tipsSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ProTip, 'id'>) }))
            .filter((t) => t.category === base.category && t.is_active !== false)
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
            .slice(0, 3)
        )
      }
    } catch (err) {
      console.error('Failed to load tradesperson detail:', err)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    const t = setTimeout(() => {
      void load()
    }, 0)
    return () => clearTimeout(t)
  }, [load])

  const openEdit = () => {
    if (!item) return
    setEditError(null)
    setEditForm({
      business_name: item.business_name ?? '',
      category: item.category,
      description: item.description ?? '',
      service_area: item.service_area,
      years_experience: item.years_experience !== null ? String(item.years_experience) : '',
      license_number: item.license_number ?? '',
      diagnostic_fee: item.diagnostic_fee !== null ? String(item.diagnostic_fee) : '',
      hourly_rate: item.hourly_rate !== null ? String(item.hourly_rate) : '',
      speaks_telugu: item.speaks_telugu,
      emergency_24_7: item.emergency_24_7,
      insurance_verified: item.insurance_verified,
    })
    setEditOpen(true)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!item) return
    if (!editForm.business_name.trim()) {
      setEditError('Business name is required.')
      return
    }
    setSavingEdit(true)
    setEditError(null)
    try {
      await updateDoc(doc(db, 'tradespeople', item.id), {
        business_name: editForm.business_name.trim(),
        category: editForm.category,
        description: editForm.description.trim() || null,
        service_area: editForm.service_area,
        years_experience: editForm.years_experience ? Number(editForm.years_experience) : null,
        license_number: editForm.license_number.trim() || null,
        diagnostic_fee: editForm.diagnostic_fee ? Number(editForm.diagnostic_fee) : null,
        hourly_rate: editForm.hourly_rate ? Number(editForm.hourly_rate) : null,
        speaks_telugu: editForm.speaks_telugu,
        emergency_24_7: editForm.emergency_24_7,
        insurance_verified: editForm.insurance_verified,
        updated_at: new Date().toISOString(),
      })
      setEditOpen(false)
      await load()
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update listing.')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleToggleActive = async () => {
    if (!item) return
    setToggling(true)
    try {
      const nextActive = !item.is_active
      await updateDoc(doc(db, 'tradespeople', item.id), {
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      setItem({ ...item, is_active: nextActive })
    } finally {
      setToggling(false)
    }
  }

  const handleDelete = async () => {
    if (!item || !myProfile?.is_admin) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteDoc(doc(db, 'tradespeople', item.id))
      router.push('/directory')
      router.refresh()
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete tradesperson.')
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    )
  }

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-text mb-3">Listing Not Found</h1>
        <p className="text-text-muted mb-6">This tradesperson listing may have been removed or deactivated.</p>
        <Button variant="outline" onClick={() => router.push('/directory')}>
          Back to Directory
        </Button>
      </div>
    )
  }

  const displayTitle = item.business_name || item.profiles.display_name
  const addedByName = item.added_by_name || item.profiles.display_name || 'Community Member'
  const isAdmin = myProfile?.is_admin === true
  const canEdit = Boolean(user && !user.isAnonymous && (user.uid === item.profile_id || isAdmin))

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/directory"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Tradesperson Directory
        </Link>
        <SaveShareButtons
          id={item.id}
          type="tradesperson"
          title={displayTitle}
          subtitle={formatCategoryLabel(item.category)}
          href={`/directory/${item.id}`}
        />
      </div>

      {/* Main Profile Card */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-teal flex items-center justify-center text-white font-heading font-bold text-2xl flex-shrink-0">
              {displayTitle[0]?.toUpperCase() || 'T'}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-heading text-2xl sm:text-3xl font-bold text-text">
                  {displayTitle}
                </h1>
                <StatusDot status={item.profiles.availability} />
                {!item.is_active && <Badge variant="red">Paused</Badge>}
              </div>
              <p className="text-text-muted font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>{formatCategoryLabel(item.category)}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-violet-300">
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Added by <strong className="text-white font-semibold">{addedByName}</strong>
                </span>
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {item.speaks_telugu && (
                  <Badge variant="teal" icon={<Globe className="w-3 h-3" />}>Speaks Telugu</Badge>
                )}
                {item.emergency_24_7 && (
                  <Badge variant="orange" icon={<Zap className="w-3 h-3" />}>Emergency 24/7</Badge>
                )}
                {item.community_vouched && <VouchedBadge />}
                {item.insurance_verified && (
                  <Badge variant="green" icon={<ShieldCheck className="w-3 h-3" />}>Insured</Badge>
                )}
              </div>

              {item.total_reviews > 0 && (
                <StarRating
                  rating={item.avg_rating}
                  reviewCount={item.total_reviews}
                  size="md"
                  className="mt-3"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            <HandshakeButton
              responderId={item.profile_id}
              responderName={displayTitle}
              contextType="tradesperson"
              contextId={item.id}
              contextLabel={displayTitle}
            />
            {(canEdit || isAdmin) && (
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Pencil className="w-3.5 h-3.5" />}
                      onClick={openEdit}
                    >
                      Edit Listing
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={toggling}
                      leftIcon={<Power className="w-3.5 h-3.5" />}
                      onClick={() => void handleToggleActive()}
                    >
                      {item.is_active ? 'Pause' : 'Activate'}
                    </Button>
                  </>
                )}
                {isAdmin && (
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setDeleteError(null)
                      setConfirmDeleteOpen(true)
                    }}
                  >
                    Delete
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {item.profiles.emergency_note && (
          <div className="mt-5 rounded-lg bg-primary-50 border border-primary-200 px-4 py-3 text-sm text-primary-dark">
            <strong>Availability Note:</strong> {item.profiles.emergency_note}
          </div>
        )}

        {item.description && (
          <div className="mt-6 pt-6 border-t border-white/[0.08]">
            <h2 className="font-heading font-bold text-lg text-text mb-2">About the Service</h2>
            <p className="text-text-muted leading-relaxed whitespace-pre-line">{item.description}</p>
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-white/[0.08] grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <MapPin className="w-3.5 h-3.5 text-secondary" />
              Approximate Area
            </div>
            <p className="text-sm font-semibold text-text">
              {item.profiles.location_label || item.profiles.halton_town || 'Halton Region'}
            </p>
            {item.service_area.length > 0 && (
              <p className="text-xs text-text-muted mt-1">Serves: {item.service_area.join(', ')}</p>
            )}
          </div>

          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <DollarSign className="w-3.5 h-3.5 text-secondary" />
              Rates
            </div>
            <p className="text-sm font-semibold text-text">
              {item.diagnostic_fee ? `$${item.diagnostic_fee} diagnostic` : 'Quote on request'}
            </p>
            {item.hourly_rate && (
              <p className="text-xs text-text-muted mt-1">${item.hourly_rate}/hr labour</p>
            )}
          </div>

          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <Clock className="w-3.5 h-3.5 text-secondary" />
              Experience
            </div>
            <p className="text-sm font-semibold text-text">
              {item.years_experience !== null ? `${item.years_experience}+ years` : 'Not specified'}
            </p>
          </div>

          <div className="bg-bg rounded-lg p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase mb-1">
              <Award className="w-3.5 h-3.5 text-secondary" />
              License
            </div>
            <p className="text-sm font-semibold text-text">
              {item.license_number || 'Ask provider'}
            </p>
          </div>
        </div>
      </Card>

      {proTips.length > 0 && (
        <section aria-labelledby="detail-tips-heading">
          <h2 id="detail-tips-heading" className="font-heading text-xl font-bold text-secondary mb-3 flex items-center gap-2">
            <span aria-hidden="true">💡</span>
            GTA Pro-Tips for Hiring a {formatCategoryLabel(item.category)}
          </h2>
          <div className="space-y-2">
            {proTips.map((tip) => (
              <ProTipCard key={tip.id} tip={tip} locale={locale} />
            ))}
          </div>
        </section>
      )}

      <ReviewSection
        entityCollection="tradespeople"
        reviewsCollection="reviews"
        entityIdField="tradesperson_id"
        entityId={item.id}
        onRatingUpdated={(avg, count) =>
          setItem((prev) => (prev ? { ...prev, avg_rating: avg, total_reviews: count } : prev))
        }
      />

      {/* Owner Edit Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Tradesperson Listing"
        >
          <div className="bg-surface rounded-xl shadow-elevated max-w-xl w-full max-h-[90dvh] overflow-y-auto">
            <div className="bg-gradient-teal px-5 py-4 text-white flex items-center justify-between sticky top-0">
              <h3 className="font-heading font-bold text-lg text-white">Edit Listing</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 rounded hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              {editError && (
                <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-md px-3 py-2 text-sm">
                  {editError}
                </div>
              )}
              <div>
                <label htmlFor="edit-biz" className="block text-sm font-semibold text-text mb-1">
                  Business / Service Name
                </label>
                <input
                  id="edit-biz"
                  name="business_name"
                  type="text"
                  className="input"
                  value={editForm.business_name}
                  onChange={(e) => setEditForm((p) => ({ ...p, business_name: e.target.value }))}
                  required
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-cat" className="block text-sm font-semibold text-text mb-1">
                    Category
                  </label>
                  <select
                    id="edit-cat"
                    name="category"
                    className="input"
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, category: e.target.value as TradeCategory }))
                    }
                  >
                    {TRADE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-exp" className="block text-sm font-semibold text-text mb-1">
                    Years Experience
                  </label>
                  <input
                    id="edit-exp"
                    name="years_experience"
                    type="number"
                    min="0"
                    className="input"
                    value={editForm.years_experience}
                    onChange={(e) => setEditForm((p) => ({ ...p, years_experience: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="edit-diag" className="block text-sm font-semibold text-text mb-1">
                    Diagnostic ($)
                  </label>
                  <input
                    id="edit-diag"
                    name="diagnostic_fee"
                    type="number"
                    min="0"
                    className="input"
                    value={editForm.diagnostic_fee}
                    onChange={(e) => setEditForm((p) => ({ ...p, diagnostic_fee: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="edit-rate" className="block text-sm font-semibold text-text mb-1">
                    Hourly ($)
                  </label>
                  <input
                    id="edit-rate"
                    name="hourly_rate"
                    type="number"
                    min="0"
                    className="input"
                    value={editForm.hourly_rate}
                    onChange={(e) => setEditForm((p) => ({ ...p, hourly_rate: e.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="edit-lic" className="block text-sm font-semibold text-text mb-1">
                    License #
                  </label>
                  <input
                    id="edit-lic"
                    name="license_number"
                    type="text"
                    className="input"
                    value={editForm.license_number}
                    onChange={(e) => setEditForm((p) => ({ ...p, license_number: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <span className="block text-sm font-semibold text-text mb-1.5">Service Areas</span>
                <div className="flex flex-wrap gap-3">
                  {HALTON_TOWNS.map((town) => (
                    <label key={town.value} className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.service_area.includes(town.value)}
                        onChange={() =>
                          setEditForm((p) => ({
                            ...p,
                            service_area: p.service_area.includes(town.value)
                              ? p.service_area.filter((t) => t !== town.value)
                              : [...p.service_area, town.value],
                          }))
                        }
                        className="w-4 h-4 accent-secondary rounded"
                      />
                      {town.label}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="edit-desc" className="block text-sm font-semibold text-text mb-1">
                  Description
                </label>
                <textarea
                  id="edit-desc"
                  name="description"
                  rows={3}
                  className="input"
                  value={editForm.description}
                  onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.speaks_telugu}
                    onChange={(e) => setEditForm((p) => ({ ...p, speaks_telugu: e.target.checked }))}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  Speaks Telugu
                </label>
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.emergency_24_7}
                    onChange={(e) => setEditForm((p) => ({ ...p, emergency_24_7: e.target.checked }))}
                    className="w-4 h-4 accent-danger rounded"
                  />
                  Emergency 24/7
                </label>
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.insurance_verified}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, insurance_verified: e.target.checked }))
                    }
                    className="w-4 h-4 accent-success rounded"
                  />
                  Insured
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={savingEdit}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin-Only Delete Confirmation Modal */}
      {confirmDeleteOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tradesperson-title"
        >
          <div className="bg-[#212742] border border-red-400/30 rounded-2xl shadow-elevated max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <h2
                id="delete-tradesperson-title"
                className="font-heading text-lg font-bold text-white flex items-center gap-2"
              >
                <Trash2 className="w-5 h-5 text-red-400" aria-hidden="true" />
                Delete Tradesperson
              </h2>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-300 mb-4">
              Are you sure you want to permanently delete{' '}
              <strong className="text-white">{displayTitle}</strong>? This action cannot be undone.
            </p>
            {deleteError && (
              <div role="alert" className="bg-danger/10 text-danger rounded-md p-3 text-sm mb-4">
                {deleteError}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.1]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDeleteOpen(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={deleting}
                onClick={() => void handleDelete()}
              >
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
