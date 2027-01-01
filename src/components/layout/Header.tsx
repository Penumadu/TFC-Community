'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { clsx } from 'clsx'
import { useAuth } from '@/lib/auth/AuthContext'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useChat } from '@/components/chat/ChatContext'
import {
  Menu,
  X,
  Users,
  Building2,
  Baby,
  Clock,
  LogIn,
  User,
  Globe,
  Zap,
  ShieldAlert,
  LogOut,
  Home,
  Sparkles,
} from 'lucide-react'

const navItems = [
  { key: 'overview', labelFallback: 'Overview', href: '/', icon: Home, exact: true },
  { key: 'directory', href: '/directory', icon: Users },
  { key: 'venues', href: '/venues', icon: Building2 },
  { key: 'childcare', href: '/childcare', icon: Baby },
  { key: 'coop', href: '/coop', icon: Clock },
]

interface HeaderProps {
  isAuthenticated?: boolean
  isGuest?: boolean
  userDisplayName?: string
  isAdmin?: boolean
}

export default function Header({
  isAuthenticated: isAuthProp = false,
  isGuest: isGuestProp = false,
  userDisplayName: nameProp,
  isAdmin: isAdminProp = false,
}: HeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, profile, signOutUser } = useAuth()
  const { locale, dict, toggleLanguage, isLoading: langLoading } = useLanguage()
  const { openChat } = useChat()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const isGuest = isGuestProp || Boolean(user?.isAnonymous)
  const isAuthenticated = !isGuest && (isAuthProp || Boolean(user))
  const userDisplayName = profile?.display_name || nameProp
  const isAdmin = !isGuest && (profile?.is_admin === true || isAdminProp)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await signOutUser()
      router.push('/login')
      router.refresh()
    } catch (e) {
      console.error('Logout error:', e)
    } finally {
      setIsLoggingOut(false)
    }
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const t = (key: string, fallback?: string) => {
    const keys = key.split('.')
    let v: unknown = dict
    for (const k of keys) {
      if (v && typeof v === 'object' && k in (v as object)) {
        v = (v as Record<string, unknown>)[k]
      } else {
        return fallback ?? key
      }
    }
    return typeof v === 'string' ? v : (fallback ?? key)
  }

  const avatarInitial = (userDisplayName || 'M')[0]?.toUpperCase() || 'M'

  return (
    <header
      className={clsx(
        'sticky top-0 z-50 safe-top transition-all duration-200',
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm'
          : 'bg-white border-b border-slate-200'
      )}
      role="banner"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
            aria-label="TFC Community Portal – Home"
          >
            <div
              className="w-9 h-9 rounded-lg bg-[#1E3A8A] flex items-center justify-center shadow-xs group-hover:bg-[#1D4ED8] transition-colors"
              aria-hidden="true"
            >
              <span className="text-white font-heading font-extrabold text-lg leading-none tracking-tight">
                T
              </span>
            </div>
            <div className="hidden sm:block">
              <span className="font-heading font-bold text-slate-900 text-base leading-tight tracking-tight block">
                TFC
              </span>
              <span className="block text-[11px] text-slate-500 leading-tight -mt-0.5">
                Community Portal
              </span>
            </div>
          </Link>

          {/* Clean Segmented Navigation Bar */}
          <nav
            className="hidden md:flex items-center gap-1 bg-slate-100 border border-slate-200/80 rounded-xl p-1"
            role="navigation"
            aria-label="Main navigation"
          >
            {navItems.map(({ key, labelFallback, href, exact }) => {
              const active = exact
                ? pathname === href
                : pathname === href || pathname?.startsWith(`${href}/`)
              return (
                <Link
                  key={key}
                  href={href}
                  className={clsx(
                    'px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all duration-150',
                    active
                      ? 'bg-white text-[#1E3A8A] font-semibold shadow-xs border border-slate-200/80'
                      : 'text-slate-600 border border-transparent hover:text-slate-900 hover:bg-white/60'
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  {t(`nav.${key}`, labelFallback)}
                </Link>
              )
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            {/* Ask TFC AI Quick Trigger */}
            <button
              type="button"
              onClick={() => openChat()}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-semibold hover:bg-blue-100 hover:border-blue-300 transition-colors cursor-pointer"
              aria-label="Ask TFC AI Assistant"
              title="Ask TFC AI (⌘K)"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span className="hidden lg:inline">{locale === 'te' ? 'AI అడగండి' : 'Ask AI'}</span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={toggleLanguage}
              disabled={langLoading}
              className={clsx(
                'flex items-center justify-center gap-1 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors',
                locale === 'te'
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300',
                langLoading && 'opacity-60 cursor-wait'
              )}
              aria-label={locale === 'en' ? 'Switch to Telugu' : 'తెలుగు నుండి English కి మారండి'}
              title={locale === 'en' ? 'తెలుగుకు మారు' : 'Switch to English'}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span aria-hidden="true">{locale === 'en' ? 'తె' : 'EN'}</span>
            </button>

            {/* Emergency Pill */}
            <Link
              href="/directory?emergency=true"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 text-xs font-semibold hover:bg-orange-100 transition-colors"
              aria-label="Emergency help — find available tradespeople now"
              title={t('nav.emergency')}
            >
              <Zap className="w-3.5 h-3.5 fill-orange-500 text-orange-500" aria-hidden="true" />
              <span className="hidden xl:inline">{t('nav.emergency')}</span>
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                    title={t('nav.admin')}
                    aria-label={t('nav.admin')}
                  >
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}

                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-lg bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-slate-100 transition-colors"
                  title={userDisplayName || t('nav.profile')}
                >
                  <span className="w-6 h-6 rounded-full bg-[#1E3A8A] text-white inline-flex items-center justify-center text-xs font-bold">
                    {avatarInitial}
                  </span>
                  <span className="hidden sm:block text-xs font-semibold text-slate-800 max-w-[96px] truncate">
                    {userDisplayName || t('nav.profile')}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-600 hover:border-red-300 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                  title={t('nav.logout')}
                  aria-label={t('nav.logout')}
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-sm font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] shadow-xs transition-colors"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                {t('nav.login')}
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden p-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 transition-colors"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <div
        id="mobile-nav"
        role="navigation"
        aria-label="Mobile navigation"
        className={clsx(
          'md:hidden overflow-hidden transition-all duration-300 ease-in-out border-t border-slate-200',
          mobileOpen ? 'max-h-[34rem] opacity-100' : 'max-h-0 opacity-0'
        )}
      >
        <div className="px-4 py-3 space-y-1 bg-white safe-bottom">
          {navItems.map(({ key, labelFallback, href, icon: Icon, exact }) => {
            const active = exact
              ? pathname === href
              : pathname === href || pathname?.startsWith(`${href}/`)
            return (
              <Link
                key={key}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={clsx(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 text-[#1E3A8A] font-semibold border border-blue-200'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                {t(`nav.${key}`, labelFallback)}
              </Link>
            )
          })}

          <Link
            href="/directory?emergency=true"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-orange-700 hover:bg-orange-50"
          >
            <Zap className="w-4 h-4" aria-hidden="true" />
            {t('nav.emergency')}
          </Link>

          <div className="pt-2 mt-2 border-t border-slate-200 space-y-1">
            {isAuthenticated ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <User className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  {userDisplayName || t('nav.profile')}
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-amber-700 hover:bg-amber-50"
                  >
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    {t('nav.admin')}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    void handleLogout()
                  }}
                  disabled={isLoggingOut}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-[#1D4ED8] hover:bg-blue-50"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                {t('nav.login')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
