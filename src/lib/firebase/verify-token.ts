import { createVerify } from 'node:crypto'

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
const DEFAULT_CACHE_MS = 60 * 60 * 1000 // 1 hour

export interface VerifiedFirebaseToken {
  uid: string
  email?: string
  phone_number?: string
  name?: string
  picture?: string
  firebase?: {
    sign_in_provider?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

let cachedCerts: Record<string, string> | null = null
let cacheExpiresAt = 0

function parseMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return DEFAULT_CACHE_MS
  const match = cacheControl.match(/max-age=(\d+)/i)
  if (!match) return DEFAULT_CACHE_MS
  const seconds = Number(match[1])
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_CACHE_MS
  return seconds * 1000
}

async function fetchPublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now()
  if (!forceRefresh && cachedCerts && now < cacheExpiresAt) {
    return cachedCerts
  }

  const res = await fetch(GOOGLE_CERTS_URL, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${res.status})`)
  }

  const certs = (await res.json()) as Record<string, string>
  cachedCerts = certs
  cacheExpiresAt = now + parseMaxAgeMs(res.headers.get('cache-control'))
  return certs
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8')
  return JSON.parse(json) as T
}

export async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<VerifiedFirebaseToken> {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('ID token is required')
  }
  if (!projectId) {
    throw new Error('Firebase project ID is required')
  }

  const parts = idToken.split('.')
  if (parts.length !== 3) {
    throw new Error('Malformed JWT')
  }

  const [headerB64, payloadB64, signatureB64] = parts
  if (!headerB64 || !payloadB64 || !signatureB64) {
    throw new Error('Malformed JWT segments')
  }

  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerB64)
  if (header.alg !== 'RS256') {
    throw new Error('Unsupported JWT algorithm')
  }
  if (typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Missing JWT kid header')
  }

  let certs = await fetchPublicCerts(false)
  let certPem = certs[header.kid]
  if (!certPem) {
    // Key rotation fallback: refresh once
    certs = await fetchPublicCerts(true)
    certPem = certs[header.kid]
  }
  if (!certPem) {
    throw new Error('No matching Firebase signing certificate found')
  }

  const signature = Buffer.from(signatureB64, 'base64url')
  const verifier = createVerify('RSA-SHA256')
  verifier.update(`${headerB64}.${payloadB64}`)
  verifier.end()
  const isValid = verifier.verify(certPem, signature)
  if (!isValid) {
    throw new Error('Invalid JWT signature')
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64)
  const nowSec = Math.floor(Date.now() / 1000)

  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 60) {
    throw new Error('Firebase ID token has expired')
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at time is invalid')
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('Firebase ID token auth_time is invalid')
  }
  if (payload.aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch')
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase ID token issuer mismatch')
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject is invalid')
  }

  return {
    ...payload,
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    phone_number: typeof payload.phone_number === 'string' ? payload.phone_number : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    firebase:
      payload.firebase && typeof payload.firebase === 'object'
        ? (payload.firebase as VerifiedFirebaseToken['firebase'])
        : undefined,
  }
}
