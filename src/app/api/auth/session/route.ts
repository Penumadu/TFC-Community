import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb, getFirebaseProjectId, hasAdminCredentials } from '@/lib/firebase/server'
import { verifyFirebaseIdToken } from '@/lib/firebase/verify-token'
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  getServerSession,
  signSessionToken,
} from '@/lib/auth/session'

export async function GET() {
  const session = await getServerSession()
  if (!session || session.isAnonymous) {
    return NextResponse.json({ authenticated: false, user: null })
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      uid: session.uid,
      email: session.email ?? null,
      phone: session.phone ?? null,
      isAnonymous: false,
    },
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { idToken?: unknown }
    const idToken = typeof body?.idToken === 'string' ? body.idToken : ''

    if (!idToken) {
      return NextResponse.json({ error: 'No ID token provided' }, { status: 400 })
    }

    const projectId = getFirebaseProjectId()
    if (!projectId) {
      return NextResponse.json(
        { error: 'Firebase project is not configured on the server.' },
        { status: 500 }
      )
    }

    const decodedToken = await verifyFirebaseIdToken(idToken, projectId)
    const uid = decodedToken.uid
    const email = decodedToken.email
    const phone = decodedToken.phone_number
    const isAnonymous = decodedToken.firebase?.sign_in_provider === 'anonymous'

    if (isAnonymous) {
      return NextResponse.json(
        { error: 'Guest access is restricted. Please sign in with Google, Email, or Phone.' },
        { status: 403 }
      )
    }

    // If Admin credentials are configured, ensure the user profile document exists
    if (hasAdminCredentials()) {
      try {
        const adminDb = await getAdminDb()
        const profileRef = adminDb.collection('profiles').doc(uid)
        const snap = await profileRef.get()
        if (!snap.exists) {
          const now = new Date().toISOString()
          const displayName =
            (decodedToken.name && decodedToken.name.trim()) ||
            (email ? email.split('@')[0] : null) ||
            (phone ? 'Verified Member' : null) ||
            (isAnonymous ? 'Guest Member' : 'Community Member')

          await profileRef.set({
            display_name: displayName,
            phone_verified: Boolean(phone),
            tier: 'tier1_browser',
            languages: ['English'],
            location_label: null,
            halton_town: 'Milton',
            vsc_status: null,
            availability: 'available',
            avatar_url: decodedToken.picture ?? null,
            bio: null,
            is_admin: false,
            is_suspended: false,
            created_at: now,
            updated_at: now,
          })
        }
      } catch (dbErr) {
        console.warn('Could not ensure profile via Admin SDK:', dbErr)
      }
    }

    const signedToken = await signSessionToken({ uid, email, phone, isAnonymous })
    const response = NextResponse.json({ status: 'success', uid })

    response.cookies.set(SESSION_COOKIE_NAME, signedToken, {
      maxAge: SESSION_MAX_AGE_SECONDS,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    })

    return response
  } catch (err: unknown) {
    console.error('Error verifying ID token:', err)
    return NextResponse.json({ error: 'Unauthorized: invalid ID token' }, { status: 401 })
  }
}

export async function DELETE() {
  const response = NextResponse.json({ status: 'success' })
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    maxAge: 0,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
  return response
}
