import {
  getApps,
  initializeApp,
  applicationDefault,
  cert,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

function parseServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY
  if (raw) {
    try {
      const jsonStr = raw.trim().startsWith('{')
        ? raw
        : Buffer.from(raw, 'base64').toString('utf8')
      const parsed = JSON.parse(jsonStr) as ServiceAccount
      if (parsed.projectId || (parsed as Record<string, unknown>).project_id) {
        return parsed
      }
    } catch (err) {
      console.warn('Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', err)
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID
  if (clientEmail && privateKey && projectId) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }
  }

  return null
}

export function hasAdminCredentials(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
      (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS
  )
}

export function hasFirebaseProjectId(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID)
}

let cachedApp: App | null = null

export function getAdminApp(): App {
  if (cachedApp) return cachedApp
  const existing = getApps()
  if (existing.length > 0) {
    cachedApp = existing[0]
    return cachedApp
  }

  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    'demo-project'

  const serviceAccount = parseServiceAccount()
  if (serviceAccount) {
    cachedApp = initializeApp({ credential: cert(serviceAccount), projectId })
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    cachedApp = initializeApp({ credential: applicationDefault(), projectId })
  } else {
    // Sufficient for verifyIdToken(idToken) when projectId is set
    cachedApp = initializeApp({ projectId })
  }

  return cachedApp
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp())
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp())
}
