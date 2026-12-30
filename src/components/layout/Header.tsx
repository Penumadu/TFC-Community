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
        'sticky top-0 z-50 safe-top transition-all duration-300',
        scrolled
          ? 'bg-[#181D34]/92 backdrop-blur-xl border-b border-white/[0.13] shadow-[0_8px_30px_rgba(0,0,0,0.5)]'
          : 'bg-[#161A2E]/80 backdrop-blur-md border-b border-white/[0.1]'
      )}
      role="banner"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18 gap-4">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
            aria-label="TFC Community Portal – Home"
          >
            <div
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-white to-violet-200 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.35)] group-hover:scale-105 transition-transform"
              aria-hidden="true"
            >
              <span className="text-[#090912] font-heading font-extrabold text-xl leading-none tracking-tighter">
                T
              </span>
            </div>
            <div className="hidden sm:block">
              <span className="font-heading font-bold text-white text-base leading-tight tracking-tight block">
                TFC
              </span>
              <span className="block text-[11px] text-slate-400 leading-tight -mt-0.5">
                Community Portal
              </span>
            </div>
          </Link>

          {/* Centered Dark Pill Navigation Bar (Mockup Signature) */}
          <nav
            className="hidden md:flex items-center gap-1 bg-[#212742]/90 border border-white/[0.11] rounded-full p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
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
                    'px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200',
                    active
                      ? 'bg-violet-500/18 text-white border border-violet-400/60 shadow-[0_0_16px_rgba(139,92,246,0.28)]'
                      : 'text-slate-400 border border-transparent hover:text-white hover:bg-white/[0.05]'
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  {t(`nav.${key}`, labelFallback)}
                </Link>
              )
            })}
          </nav>

          {/* Right Circular Icon Utility Controls */}
          <div className="flex items-center gap-2">
            {/* Ask TFC AI Quick Trigger */}
            <button
              type="button"
              onClick={() => openChat()}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-violet-500/20 text-violet-200 border border-violet-400/45 text-xs font-semibold hover:bg-violet-500/35 hover:text-white transition-all cursor-pointer shadow-[0_0_14px_rgba(139,92,246,0.22)]"
              aria-label="Ask TFC AI Assistant"
              title="Ask TFC AI (⌘K)"
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              <span className="hidden lg:inline">{locale === 'te' ? 'AI అడగండి' : 'Ask AI'}</span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={toggleLanguage}
              disabled={langLoading}
              className={clsx(
                'flex items-center justify-center gap-1 h-9 px-3 rounded-full border text-xs font-bold cursor-pointer transition-all duration-200',
                locale === 'te'
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white border-violet-400/60 shadow-glow'
                  : 'bg-[#252C4B] text-slate-200 border-white/10 hover:border-violet-400/50 hover:text-white',
                langLoading && 'opacity-60 cursor-wait'
              )}
              aria-label={locale === 'en' ? 'Switch to Telugu' : 'తెలుగు నుండి English కి మారండి'}
              title={locale === 'en' ? 'తెలుగుకు మారు' : 'Switch to English'}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span aria-hidden="true">{locale === 'en' ? 'తె' : 'EN'}</span>
            </button>

            {/* Emergency Lightning Pill */}
            <Link
              href="/directory?emergency=true"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-[#252C4B] text-fuchsia-300 border border-fuchsia-500/35 text-xs font-semibold hover:bg-fuchsia-500/20 hover:text-white transition-all shadow-[0_0_16px_rgba(232,121,249,0.18)]"
              aria-label="Emergency help — find available tradespeople now"
              title={t('nav.emergency')}
            >
              <Zap className="w-3.5 h-3.5 fill-fuchsia-400 text-fuchsia-400" aria-hidden="true" />
              <span className="hidden xl:inline">{t('nav.emergency')}</span>
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#252C4B] text-amber-300 border border-amber-400/35 hover:bg-amber-400/20 transition-colors"
                    title={t('nav.admin')}
                    aria-label={t('nav.admin')}
                  >
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}

                {/* Glowing Ring Avatar Link to Profile */}
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-[#252C4B] border border-white/10 hover:border-violet-400/50 transition-all"
                  title={userDisplayName || t('nav.profile')}
                >
                  <span className="w-7 h-7 rounded-full p-[2px] ring-gradient-violet inline-flex items-center justify-center">
                    <span className="w-full h-full rounded-full bg-[#212742] flex items-center justify-center text-xs font-bold text-white">
                      {avatarInitial}
                    </span>
                  </span>
                  <span className="hidden sm:block text-xs font-semibold text-slate-200 max-w-[96px] truncate">
                    {userDisplayName || t('nav.profile')}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#252C4B] border border-white/10 text-slate-300 hover:border-red-400/50 hover:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer disabled:opacity-50"
                  title={t('nav.logout')}
                  aria-label={t('nav.logout')}
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-sm font-semibold rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white hover:from-[#9F7AEA] hover:to-[#7C3AED] shadow-glow transition-all"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                {t('nav.login')}
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden p-2 rounded-full bg-[#252C4B] border border-white/10 text-slate-300 hover:text-white transition-colors"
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
          'md:hidden overflow-hidden transition-all duration-300 ease-in-out border-t border-white/[0.1]',
          mobileOpen ? 'max-h-[34rem] opacity-100' : 'max-h-0 opacity-0'
        )}
      >
        <div className="px-4 py-3 space-y-1 bg-[#1C223B] safe-bottom">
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
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-colors',
                  active
                    ? 'bg-violet-500/20 text-white border border-violet-400/40'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-5 h-5 text-violet-400" aria-hidden="true" />
                {t(`nav.${key}`, labelFallback)}
              </Link>
            )
          })}

          <Link
            href="/directory?emergency=true"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-semibold text-fuchsia-300 hover:bg-fuchsia-500/10"
          >
            <Zap className="w-5 h-5" aria-hidden="true" />
            {t('nav.emergency')}
          </Link>

          <div className="pt-2 mt-2 border-t border-white/[0.13] space-y-1">
            {isAuthenticated ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium text-slate-200 hover:bg-white/[0.05]"
                >
                  <User className="w-5 h-5 text-violet-400" aria-hidden="true" />
                  {userDisplayName || t('nav.profile')}
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium text-amber-300 hover:bg-amber-400/10"
                  >
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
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
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium text-red-300 hover:bg-red-500/10"
                >
                  <LogOut className="w-5 h-5" aria-hidden="true" />
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-semibold text-violet-300 hover:bg-violet-500/15"
              >
                <LogIn className="w-5 h-5" aria-hidden="true" />
                {t('nav.login')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
