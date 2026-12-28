import type { App, ServiceAccount } from 'firebase-admin/app'
import type { Firestore } from 'firebase-admin/firestore'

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
  const projectId = getFirebaseProjectId()
  if (clientEmail && privateKey && projectId) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }
  }

  return null
}

export function getFirebaseProjectId(): string | null {
  return process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || null
}

export function hasAdminCredentials(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
      (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS
  )
}

export function hasFirebaseProjectId(): boolean {
  return Boolean(getFirebaseProjectId())
}

let cachedApp: App | null = null

async function getAdminApp(): Promise<App> {
  if (cachedApp) return cachedApp

  const { getApps, initializeApp, applicationDefault, cert } = await import('firebase-admin/app')
  const existing = getApps()
  if (existing.length > 0) {
    cachedApp = existing[0]
    return cachedApp
  }

  const projectId = getFirebaseProjectId() || 'demo-project'
  const serviceAccount = parseServiceAccount()

  if (serviceAccount) {
    cachedApp = initializeApp({ credential: cert(serviceAccount), projectId })
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    cachedApp = initializeApp({ credential: applicationDefault(), projectId })
  } else {
    cachedApp = initializeApp({ projectId })
  }

  return cachedApp
}

export async function getAdminDb(): Promise<Firestore> {
  const app = await getAdminApp()
  const { getFirestore } = await import('firebase-admin/firestore')
  return getFirestore(app)
}
