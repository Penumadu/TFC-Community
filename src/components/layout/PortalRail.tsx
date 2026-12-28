'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { clsx } from 'clsx'
import {
  LayoutGrid,
  Users,
  Building2,
  Baby,
  Clock,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react'
import { useAuth } from '@/lib/auth/AuthContext'

const railItems = [
  { href: '/', label: 'Overview', icon: LayoutGrid, color: 'text-violet-400', exact: true },
  { href: '/directory', label: 'Tradesperson Directory', icon: Users, color: 'text-fuchsia-400' },
  { href: '/venues', label: 'Venues & Halls', icon: Building2, color: 'text-orange-400' },
  { href: '/childcare', label: 'Childcare Network', icon: Baby, color: 'text-amber-300' },
  { href: '/coop', label: 'Time Banking & Bus Buddy', icon: Clock, color: 'text-emerald-400' },
]

export default function PortalRail({ isAdmin: isAdminProp = false }: { isAdmin?: boolean }) {
  const pathname = usePathname()
  const { profile } = useAuth()
  const isAdmin = profile?.is_admin === true || isAdminProp
  const initial = (profile?.display_name || 'M')[0]?.toUpperCase() || 'M'

  return (
    <aside
      className="hidden lg:flex w-[72px] flex-shrink-0 flex-col items-center justify-between py-6 border-r border-white/[0.06] bg-[#090A14]/70"
      aria-label="Quick navigation rail"
    >
      <div className="flex flex-col items-center gap-3">
        {railItems.map(({ href, label, icon: Icon, color, exact }) => {
          const active = exact
            ? pathname === href
            : pathname === href || pathname?.startsWith(`${href}/`)
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              className={clsx(
                'w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 border',
                active
                  ? 'bg-violet-500/20 border-violet-400/60 shadow-[0_0_18px_rgba(139,92,246,0.35)] scale-105'
                  : 'bg-[#131424] border-white/[0.07] hover:border-violet-400/40 hover:bg-[#1A1C30]'
              )}
            >
              <Icon className={clsx('w-5 h-5', active ? 'text-white' : color)} aria-hidden="true" />
            </Link>
          )
        })}

        {isAdmin && (
          <Link
            href="/admin"
            title="Admin Dashboard"
            aria-label="Admin Dashboard"
            className={clsx(
              'w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 border',
              pathname?.startsWith('/admin')
                ? 'bg-amber-400/20 border-amber-400/60 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
                : 'bg-[#131424] border-white/[0.07] hover:border-amber-400/40'
            )}
          >
            <ShieldAlert className="w-5 h-5 text-amber-300" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="flex flex-col items-center gap-3">
        <Link
          href="/profile"
          title="My Profile"
          aria-label="My Profile"
          className="w-10 h-10 rounded-full p-[2px] ring-gradient-violet inline-flex items-center justify-center hover:scale-105 transition-transform"
        >
          <span className="w-full h-full rounded-full bg-[#121321] flex items-center justify-center text-sm font-bold text-white">
            {initial}
          </span>
        </Link>
        <Link
          href="/profile#trust"
          title="Circle of Trust"
          aria-label="Circle of Trust"
          className="w-10 h-10 rounded-full bg-[#131424] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-emerald-300 hover:border-emerald-400/40 transition-colors"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  )
}
