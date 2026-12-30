'use client'

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '@/lib/firebase/client'
import { normalizeProfile, type UserProfile } from '@/lib/types/domain'

interface AuthContextValue {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  refreshProfile: () => Promise<UserProfile | null>
  signOutUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  refreshProfile: async () => null,
  signOutUser: async () => {},
})

async function ensureAndLoadProfile(firebaseUser: User): Promise<UserProfile | null> {
  if (!isFirebaseConfigured) return null
  try {
    const profileRef = doc(db, 'profiles', firebaseUser.uid)
    const snap = await getDoc(profileRef)

    if (snap.exists()) {
      return normalizeProfile(snap.id, snap.data())
    }

    const now = new Date().toISOString()
    const defaultDisplayName =
      firebaseUser.displayName?.trim() ||
      (firebaseUser.email ? firebaseUser.email.split('@')[0] : null) ||
      (firebaseUser.phoneNumber ? 'Verified Member' : null) ||
      (firebaseUser.isAnonymous ? 'Guest Member' : 'Community Member')

    const initialDoc: Record<string, unknown> = {
      display_name: defaultDisplayName,
      phone_verified: Boolean(firebaseUser.phoneNumber),
      tier: 'tier1_browser',
      languages: ['English'],
      location_label: null,
      halton_town: 'Milton',
      vsc_status: null,
      availability: 'available',
      avatar_url: firebaseUser.photoURL ?? null,
      bio: null,
      is_admin: false,
      is_suspended: false,
      created_at: now,
      updated_at: now,
    }

    await setDoc(profileRef, initialDoc, { merge: true })
    return normalizeProfile(firebaseUser.uid, initialDoc)
  } catch (err) {
    console.warn('Could not load/create profile in Firestore:', err)
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    if (!isFirebaseConfigured) {
      const timer = setTimeout(() => setLoading(false), 0)
      return () => clearTimeout(timer)
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Guest / anonymous Firebase sessions are restricted — sign them out automatically
      if (firebaseUser?.isAnonymous) {
        try {
          await signOut(auth)
          await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {})
        } catch {
          // ignore
        }
        setUser(null)
        setProfile(null)
        setLoading(false)
        return
      }

      setUser(firebaseUser)
      if (firebaseUser) {
        const loaded = await ensureAndLoadProfile(firebaseUser)
        setProfile(loaded)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!user || !isFirebaseConfigured) return null
    try {
      const snap = await getDoc(doc(db, 'profiles', user.uid))
      if (snap.exists()) {
        const normalized = normalizeProfile(snap.id, snap.data())
        setProfile(normalized)
        return normalized
      }
    } catch (err) {
      console.warn('Failed to refresh profile:', err)
    }
    return null
  }, [user])

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth)
    } catch (err) {
      console.warn('Firebase signOut warning:', err)
    }
    await fetch('/api/auth/session', { method: 'DELETE' })
    setUser(null)
    setProfile(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile, signOutUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
