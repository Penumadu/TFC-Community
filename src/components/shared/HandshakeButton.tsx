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
import { Handshake, CheckCircle, Clock, X, Lock, Phone, Mail } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { useAuth } from '@/lib/auth/AuthContext'
import Button from '@/components/ui/Button'
import { Badge } from '@/components/ui/index'
import {
  normalizeTimestamp,
  type HandshakeContact,
  type HandshakeContextType,
  type HandshakeRequest,
} from '@/lib/types/domain'

interface HandshakeButtonProps {
  responderId: string
  responderName: string
  contextType: HandshakeContextType
  contextId: string
  contextLabel?: string
  compact?: boolean
}

export default function HandshakeButton({
  responderId,
  responderName,
  contextType,
  contextId,
  contextLabel,
  compact = false,
}: HandshakeButtonProps) {
  const { user, profile } = useAuth()
  const [handshake, setHandshake] = useState<HandshakeRequest | null>(null)
  const [unlockedContact, setUnlockedContact] = useState<HandshakeContact | null>(null)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState('')
  const [myPhone, setMyPhone] = useState('')
  const [myEmail, setMyEmail] = useState('')
  const [preferredMethod, setPreferredMethod] = useState<'phone' | 'whatsapp' | 'email' | 'text'>('whatsapp')

  const isSelf = Boolean(user && user.uid === responderId)

  const loadExisting = useCallback(async () => {
    if (!user || isSelf) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [sentSnap, receivedSnap, privateSnap] = await Promise.all([
        getDocs(query(collection(db, 'handshake_requests'), where('requester_id', '==', user.uid))),
        getDocs(query(collection(db, 'handshake_requests'), where('responder_id', '==', user.uid))),
        getDoc(doc(db, 'profiles', user.uid, 'private', 'contact')).catch(() => null),
      ])

      if (privateSnap?.exists()) {
        const c = privateSnap.data()
        if (typeof c.phone === 'string') setMyPhone(c.phone)
        if (typeof c.email === 'string') setMyEmail(c.email)
        if (
          c.preferred_method === 'phone' ||
          c.preferred_method === 'whatsapp' ||
          c.preferred_method === 'email' ||
          c.preferred_method === 'text'
        ) {
          setPreferredMethod(c.preferred_method)
        }
      } else if (user.email) {
        setMyEmail(user.email)
      }

      const allDocs = [...sentSnap.docs, ...receivedSnap.docs]
      const matching = allDocs
        .map((d) => {
          const data = d.data()
          return {
            id: d.id,
            requester_id: String(data.requester_id ?? ''),
            responder_id: String(data.responder_id ?? ''),
            context_type: (data.context_type ?? contextType) as HandshakeContextType,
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
          } as HandshakeRequest
        })
        .filter((h) => {
          if (h.status === 'declined' || h.status === 'expired') return false
          const involvesOther = h.requester_id === responderId || h.responder_id === responderId
          const sameContext = !contextId || !h.context_id || h.context_id === contextId
          return involvesOther && sameContext
        })
        .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))

      const found = matching[0] ?? null
      setHandshake(found)

      if (found && found.status === 'unlocked') {
        const otherUid = found.requester_id === user.uid ? found.responder_id : found.requester_id
        const contactSnap = await getDoc(
          doc(db, 'handshake_requests', found.id, 'contacts', otherUid)
        ).catch(() => null)
        if (contactSnap?.exists()) {
          setUnlockedContact(contactSnap.data() as HandshakeContact)
        }
      }
    } catch (err) {
      console.error('Handshake lookup error:', err)
    } finally {
      setLoading(false)
    }
  }, [contextId, contextType, isSelf, responderId, user])

  useEffect(() => {
    const t = setTimeout(() => {
      void loadExisting()
    }, 0)
    return () => clearTimeout(t)
  }, [loadExisting])

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!myPhone.trim() && !myEmail.trim()) {
      setError('Please provide at least a phone number or email to share upon mutual acceptance.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const now = new Date()
      const expiresAt = new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString()

      const ref = await addDoc(collection(db, 'handshake_requests'), {
        requester_id: user.uid,
        responder_id: responderId,
        context_type: contextType,
        context_id: contextId || null,
        context_label: contextLabel || responderName,
        status: 'accepted_by_one',
        requester_message: message.trim() || null,
        responder_message: null,
        requester_accepted_at: now.toISOString(),
        responder_accepted_at: null,
        unlocked_at: null,
        expires_at: expiresAt,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      })

      await setDoc(doc(db, 'handshake_requests', ref.id, 'contacts', user.uid), {
        display_name: profile?.display_name ?? user.displayName ?? 'Community Member',
        phone: myPhone.trim() || null,
        email: myEmail.trim() || null,
        preferred_method: preferredMethod,
        updated_at: now.toISOString(),
      })

      setModalOpen(false)
      setMessage('')
      await loadExisting()
    } catch (err) {
      console.error('Handshake send error:', err)
      setError(err instanceof Error ? err.message : 'Could not send connection request.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !handshake) return
    if (!myPhone.trim() && !myEmail.trim()) {
      setError('Please provide a phone number or email to share.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const now = new Date().toISOString()
      await setDoc(doc(db, 'handshake_requests', handshake.id, 'contacts', user.uid), {
        display_name: profile?.display_name ?? user.displayName ?? 'Community Member',
        phone: myPhone.trim() || null,
        email: myEmail.trim() || null,
        preferred_method: preferredMethod,
        updated_at: now,
      })

      const isRequester = handshake.requester_id === user.uid
      const updates: Record<string, unknown> = {
        updated_at: now,
      }
      if (isRequester) {
        updates.requester_accepted_at = now
        updates.status = handshake.responder_accepted_at ? 'unlocked' : 'accepted_by_one'
        if (handshake.responder_accepted_at) updates.unlocked_at = now
      } else {
        updates.responder_accepted_at = now
        updates.status = handshake.requester_accepted_at ? 'unlocked' : 'accepted_by_one'
        if (handshake.requester_accepted_at) updates.unlocked_at = now
      }

      await updateDoc(doc(db, 'handshake_requests', handshake.id), updates)
      setModalOpen(false)
      await loadExisting()
    } catch (err) {
      console.error('Handshake accept error:', err)
      setError(err instanceof Error ? err.message : 'Could not accept request.')
    } finally {
      setSubmitting(false)
    }
  }

  if (isSelf) {
    return (
      <Badge variant="gray" icon={<Handshake className="w-3 h-3" />}>
        This is your listing
      </Badge>
    )
  }

  if (!user) {
    return (
      <Link href="/login" className="btn-primary text-sm">
        <Handshake className="w-4 h-4" />
        Sign in to Connect
      </Link>
    )
  }

  if (loading) {
    return <span className="text-sm text-text-muted">Checking connection...</span>
  }

  if (handshake?.status === 'unlocked') {
    return (
      <div className="rounded-lg bg-success-light border border-success/30 p-4 space-y-2">
        <div className="flex items-center gap-2 text-success-dark font-semibold text-sm">
          <CheckCircle className="w-4 h-4" />
          Connected! Contact Details Revealed
        </div>
        {unlockedContact ? (
          <div className="text-sm text-text space-y-1">
            <p className="font-medium">{unlockedContact.display_name}</p>
            {unlockedContact.phone && (
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-secondary" />
                <a href={`tel:${unlockedContact.phone}`} className="underline">
                  {unlockedContact.phone}
                </a>
                {unlockedContact.preferred_method && (
                  <Badge variant="teal">{unlockedContact.preferred_method}</Badge>
                )}
              </p>
            )}
            {unlockedContact.email && (
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-secondary" />
                <a href={`mailto:${unlockedContact.email}`} className="underline">
                  {unlockedContact.email}
                </a>
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-text-muted">
            Connection unlocked! Visit{' '}
            <Link href="/profile#connections" className="underline">
              Profile → Connections
            </Link>{' '}
            to view details.
          </p>
        )}
      </div>
    )
  }

  if (handshake && (handshake.status === 'requested' || handshake.status === 'accepted_by_one')) {
    const iNeedToRespond =
      (handshake.responder_id === user.uid && !handshake.responder_accepted_at) ||
      (handshake.requester_id === user.uid && !handshake.requester_accepted_at)

    if (iNeedToRespond) {
      return (
        <>
          <Button
            variant="secondary"
            size={compact ? 'sm' : 'md'}
            leftIcon={<Handshake className="w-4 h-4" />}
            onClick={() => setModalOpen(true)}
          >
            Accept &amp; Share Contact
          </Button>
          {modalOpen && (
            <HandshakeModal
              title={`Accept Connection from ${responderName}`}
              subtitle="Accepting reveals your chosen contact details to each other."
              isAccept
              message={message}
              setMessage={setMessage}
              myPhone={myPhone}
              setMyPhone={setMyPhone}
              myEmail={myEmail}
              setMyEmail={setMyEmail}
              preferredMethod={preferredMethod}
              setPreferredMethod={setPreferredMethod}
              submitting={submitting}
              error={error}
              onClose={() => setModalOpen(false)}
              onSubmit={handleAccept}
            />
          )}
        </>
      )
    }

    return (
      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-primary-50 border border-primary-200 text-primary-dark text-sm font-medium">
        <Clock className="w-4 h-4" aria-hidden="true" />
        Awaiting {responderName}&apos;s acceptance
      </div>
    )
  }

  return (
    <>
      <Button
        variant="primary"
        size={compact ? 'sm' : 'md'}
        leftIcon={<Handshake className="w-4 h-4" />}
        onClick={() => setModalOpen(true)}
      >
        Request to Connect
      </Button>

      {modalOpen && (
        <HandshakeModal
          title={`Connect with ${responderName}`}
          subtitle="Two-Way Handshake: your contact info stays hidden until both parties accept."
          isAccept={false}
          message={message}
          setMessage={setMessage}
          myPhone={myPhone}
          setMyPhone={setMyPhone}
          myEmail={myEmail}
          setMyEmail={setMyEmail}
          preferredMethod={preferredMethod}
          setPreferredMethod={setPreferredMethod}
          submitting={submitting}
          error={error}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSendRequest}
        />
      )}
    </>
  )
}

interface ModalProps {
  title: string
  subtitle: string
  isAccept: boolean
  message: string
  setMessage: (v: string) => void
  myPhone: string
  setMyPhone: (v: string) => void
  myEmail: string
  setMyEmail: (v: string) => void
  preferredMethod: 'phone' | 'whatsapp' | 'email' | 'text'
  setPreferredMethod: (v: 'phone' | 'whatsapp' | 'email' | 'text') => void
  submitting: boolean
  error: string | null
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

function HandshakeModal({
  title,
  subtitle,
  isAccept,
  message,
  setMessage,
  myPhone,
  setMyPhone,
  myEmail,
  setMyEmail,
  preferredMethod,
  setPreferredMethod,
  submitting,
  error,
  onClose,
  onSubmit,
}: ModalProps) {
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-surface rounded-xl shadow-elevated max-w-md w-full overflow-hidden">
        <div className="bg-gradient-teal px-5 py-4 text-white flex items-center justify-between">
          <div>
            <h3 className="font-heading font-bold text-lg text-white">{title}</h3>
            <p className="text-xs text-white/80 flex items-center gap-1 mt-0.5">
              <Lock className="w-3 h-3" aria-hidden="true" />
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/20 text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          {error && (
            <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-md px-3 py-2 text-sm">
              {error}
            </div>
          )}

          {!isAccept && (
            <div>
              <label htmlFor="hs-message" className="block text-sm font-semibold text-text mb-1">
                Short Message (optional)
              </label>
              <textarea
                id="hs-message"
                rows={2}
                maxLength={500}
                className="input"
                placeholder="Briefly describe what you need help with..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
          )}

          <div>
            <label htmlFor="hs-phone" className="block text-sm font-semibold text-text mb-1">
              Phone Number to Share
            </label>
            <input
              id="hs-phone"
              type="tel"
              className="input"
              placeholder="+1 (416) 555-0100"
              value={myPhone}
              onChange={(e) => setMyPhone(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="hs-email" className="block text-sm font-semibold text-text mb-1">
              Email to Share
            </label>
            <input
              id="hs-email"
              type="email"
              className="input"
              placeholder="you@example.com"
              value={myEmail}
              onChange={(e) => setMyEmail(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="hs-method" className="block text-sm font-semibold text-text mb-1">
              Preferred Contact Method
            </label>
            <select
              id="hs-method"
              className="input"
              value={preferredMethod}
              onChange={(e) =>
                setPreferredMethod(e.target.value as 'phone' | 'whatsapp' | 'email' | 'text')
              }
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="phone">Phone Call</option>
              <option value="text">Text Message (SMS)</option>
              <option value="email">Email</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={submitting}>
              {isAccept ? 'Accept & Reveal' : 'Send Request'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
