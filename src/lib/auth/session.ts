// HMAC-SHA256 signed session cookie helpers using Web Crypto API
// Compatible with both Next.js Edge Runtime (proxy.ts) and Node.js Runtime.

export const SESSION_COOKIE_NAME = 'session'
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5 // 5 days in seconds

export interface SessionPayload {
  uid: string
  email?: string
  phone?: string
  isAnonymous?: boolean
  iat: number
  exp: number
}

let warnedMissingSecret = false

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET
  if (configured && configured.length >= 16) return configured

  if (process.env.NODE_ENV === 'production' && !warnedMissingSecret) {
    warnedMissingSecret = true
    console.warn(
      'SESSION_SECRET is not set (or shorter than 16 chars). Using derived fallback secret; set SESSION_SECRET in production.'
    )
  }
  return `tfc-dev-session-${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'local'}`
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (padded.length % 4)) % 4
  const binary = atob(padded + '='.repeat(padLen))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

async function importHmacKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder()
  const keyData = encoder.encode(getSessionSecret())
  return crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
}

async function hmacSign(data: string): Promise<string> {
  const key = await importHmacKey()
  const encoder = new TextEncoder()
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
  return bytesToBase64Url(new Uint8Array(sig))
}

export async function signSessionToken(
  input: Omit<SessionPayload, 'iat' | 'exp'>
): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const payload: SessionPayload = {
    ...input,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  }
  const encodedPayload = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)))
  const signature = await hmacSign(encodedPayload)
  return `${encodedPayload}.${signature}`
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encodedPayload, signature] = parts
  if (!encodedPayload || !signature) return null

  try {
    const expectedSig = await hmacSign(encodedPayload)
    if (!constantTimeEqual(signature, expectedSig)) return null

    const decoded = new TextDecoder().decode(base64UrlToBytes(encodedPayload))
    const payload = JSON.parse(decoded) as SessionPayload
    if (!payload.uid || typeof payload.exp !== 'number') return null

    const now = Math.floor(Date.now() / 1000)
    if (payload.exp <= now) return null

    return payload
  } catch {
    return null
  }
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const { cookies } = await import('next/headers')
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  return verifySessionToken(token)
}
