import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session'

const PROTECTED_PATHS = ['/directory', '/venues', '/childcare', '/coop', '/profile', '/admin']

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const isProtected = PROTECTED_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )

  if (!isProtected) {
    return NextResponse.next()
  }

  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value
  const session = await verifySessionToken(rawCookie)

  if (!session || session.isAnonymous) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.search = ''
    loginUrl.searchParams.set('redirectTo', `${pathname}${search}`)

    const response = NextResponse.redirect(loginUrl)
    if (rawCookie) {
      response.cookies.set(SESSION_COOKIE_NAME, '', {
        maxAge: 0,
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      })
    }
    return response
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw.js|icons|og-image.png|manifest.webmanifest|~offline|api/).*)',
  ],
}
