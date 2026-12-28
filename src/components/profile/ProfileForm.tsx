'use client'

import { useEffect, useState } from 'react'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { Save, UserCircle, Lock } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import Button from '@/components/ui/Button'
import { Card } from '@/components/ui/index'
import {
  AVAILABILITY_OPTIONS,
  COMMON_LANGUAGES,
  HALTON_TOWNS,
  normalizeAvailability,
  type AvailabilityStatus,
} from '@/lib/types/domain'

type ProfileFormData = {
  display_name: string
  halton_town: string
  location_label: string
  availability: AvailabilityStatus
  emergency_note: string
  languages: string[]
  bio: string
}

interface ProfileFormProps {
  userId: string
  initialData: Partial<ProfileFormData>
  onSaved?: () => Promise<void> | void
}

export default function ProfileForm({ userId, initialData, onSaved }: ProfileFormProps) {
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState<ProfileFormData>({
    display_name: initialData.display_name || '',
    halton_town: initialData.halton_town || 'Milton',
    location_label: initialData.location_label || '',
    availability: normalizeAvailability(initialData.availability),
    emergency_note: initialData.emergency_note || '',
    languages: Array.isArray(initialData.languages) && initialData.languages.length > 0
      ? initialData.languages
      : ['English'],
    bio: initialData.bio || '',
  })

  const [privatePhone, setPrivatePhone] = useState('')
  const [privateEmail, setPrivateEmail] = useState('')
  const [preferredMethod, setPreferredMethod] = useState<'phone' | 'whatsapp' | 'email' | 'text'>('whatsapp')

  useEffect(() => {
    getDoc(doc(db, 'profiles', userId, 'private', 'contact'))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data()
          if (typeof d.phone === 'string') setPrivatePhone(d.phone)
          if (typeof d.email === 'string') setPrivateEmail(d.email)
          if (
            d.preferred_method === 'phone' ||
            d.preferred_method === 'whatsapp' ||
            d.preferred_method === 'email' ||
            d.preferred_method === 'text'
          ) {
            setPreferredMethod(d.preferred_method)
          }
        }
      })
      .catch(() => {})
  }, [userId])

  const toggleLanguage = (lang: string) => {
    setFormData((prev) => ({
      ...prev,
      languages: prev.languages.includes(lang)
        ? prev.languages.filter((l) => l !== lang)
        : [...prev.languages, lang],
    }))
    setSuccess(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.display_name.trim().length < 2) {
      setError('Display name must be at least 2 characters.')
      return
    }
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      const now = new Date().toISOString()
      await setDoc(
        doc(db, 'profiles', userId),
        {
          display_name: formData.display_name.trim(),
          halton_town: formData.halton_town,
          location_label: formData.location_label.trim() || null,
          availability: formData.availability,
          emergency_note: formData.emergency_note.trim() || null,
          languages: formData.languages.length > 0 ? formData.languages : ['English'],
          bio: formData.bio.trim() || null,
          updated_at: now,
        },
        { merge: true }
      )

      await setDoc(
        doc(db, 'profiles', userId, 'private', 'contact'),
        {
          phone: privatePhone.trim() || null,
          email: privateEmail.trim() || null,
          preferred_method: preferredMethod,
          updated_at: now,
        },
        { merge: true }
      )

      setSuccess(true)
      await onSaved?.()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Failed to update profile.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <div className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <UserCircle className="w-6 h-6 text-primary-dark" />
          </div>
          <div>
            <h2 className="text-xl font-heading font-bold text-text">Personal Information</h2>
            <p className="text-sm text-text-muted">Update your community profile and availability.</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-md p-3 text-sm mb-6">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="bg-success/10 text-success-dark border border-success/20 rounded-md p-3 text-sm mb-6">
            Profile updated successfully!
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="display_name" className="block text-sm font-semibold text-text mb-1.5">
              Display Name
            </label>
            <input
              id="display_name"
              type="text"
              className="input"
              maxLength={60}
              value={formData.display_name}
              onChange={(e) => {
                setFormData((p) => ({ ...p, display_name: e.target.value }))
                setSuccess(false)
              }}
              placeholder="How others see you in the portal"
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="halton_town" className="block text-sm font-semibold text-text mb-1.5">
                Halton Region Town
              </label>
              <select
                id="halton_town"
                className="input"
                value={formData.halton_town}
                onChange={(e) => {
                  setFormData((p) => ({ ...p, halton_town: e.target.value }))
                  setSuccess(false)
                }}
              >
                {HALTON_TOWNS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="location_label" className="block text-sm font-semibold text-text mb-1.5">
                Approximate Intersection (Fuzzy)
              </label>
              <input
                id="location_label"
                type="text"
                className="input"
                maxLength={120}
                value={formData.location_label}
                onChange={(e) => {
                  setFormData((p) => ({ ...p, location_label: e.target.value }))
                  setSuccess(false)
                }}
                placeholder="e.g. Near Derry & Thompson, Milton"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="availability" className="block text-sm font-semibold text-text mb-1.5">
                Availability Status
              </label>
              <select
                id="availability"
                className="input"
                value={formData.availability}
                onChange={(e) => {
                  setFormData((p) => ({
                    ...p,
                    availability: e.target.value as AvailabilityStatus,
                  }))
                  setSuccess(false)
                }}
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="emergency_note" className="block text-sm font-semibold text-text mb-1.5">
                Status Note (optional)
              </label>
              <input
                id="emergency_note"
                type="text"
                className="input"
                maxLength={200}
                value={formData.emergency_note}
                onChange={(e) => {
                  setFormData((p) => ({ ...p, emergency_note: e.target.value }))
                  setSuccess(false)
                }}
                placeholder="e.g. Available after 5 PM today"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-text mb-2">Languages Spoken</span>
            <div className="flex flex-wrap gap-3">
              {COMMON_LANGUAGES.map((lang) => (
                <label key={lang} className="inline-flex items-center gap-2 text-sm text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.languages.includes(lang)}
                    onChange={() => toggleLanguage(lang)}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  {lang}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="bio" className="block text-sm font-semibold text-text mb-1.5">
              Short Bio (optional)
            </label>
            <textarea
              id="bio"
              rows={3}
              maxLength={500}
              className="input"
              value={formData.bio}
              onChange={(e) => {
                setFormData((p) => ({ ...p, bio: e.target.value }))
                setSuccess(false)
              }}
              placeholder="A brief introduction for fellow community members..."
            />
          </div>

          {/* Private Contact Info */}
          <div className="pt-5 border-t border-white/[0.08] space-y-4">
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 text-secondary mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-text text-sm">Private Contact Details</h3>
                <p className="text-xs text-text-muted">
                  Stored privately — never displayed publicly. Used to pre-fill Two-Way Handshake requests.
                </p>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="private_phone" className="block text-xs font-semibold text-text mb-1">
                  Phone Number
                </label>
                <input
                  id="private_phone"
                  type="tel"
                  className="input text-sm"
                  placeholder="+1 (416) 555-0100"
                  value={privatePhone}
                  onChange={(e) => setPrivatePhone(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="private_email" className="block text-xs font-semibold text-text mb-1">
                  Email
                </label>
                <input
                  id="private_email"
                  type="email"
                  className="input text-sm"
                  placeholder="you@example.com"
                  value={privateEmail}
                  onChange={(e) => setPrivateEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="preferred_method" className="block text-xs font-semibold text-text mb-1">
                  Preferred Method
                </label>
                <select
                  id="preferred_method"
                  className="input text-sm"
                  value={preferredMethod}
                  onChange={(e) =>
                    setPreferredMethod(e.target.value as 'phone' | 'whatsapp' | 'email' | 'text')
                  }
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="phone">Phone Call</option>
                  <option value="text">Text Message</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex justify-end">
            <Button type="submit" variant="primary" loading={loading} leftIcon={<Save className="w-4 h-4" />}>
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </Card>
  )
}
