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
  { href: '/', label: 'Overview', icon: LayoutGrid, exact: true },
  { href: '/directory', label: 'Tradesperson Directory', icon: Users },
  { href: '/venues', label: 'Venues & Halls', icon: Building2 },
  { href: '/childcare', label: 'Childcare Network', icon: Baby },
  { href: '/coop', label: 'Time Banking & Bus Buddy', icon: Clock },
]

export default function PortalRail({ isAdmin: isAdminProp = false }: { isAdmin?: boolean }) {
  const pathname = usePathname()
  const { profile } = useAuth()
  const isAdmin = profile?.is_admin === true || isAdminProp
  const initial = (profile?.display_name || 'M')[0]?.toUpperCase() || 'M'

  return (
    <aside
      className="hidden lg:flex w-[68px] flex-shrink-0 flex-col items-center justify-between py-5 border-r border-slate-200 bg-white"
      aria-label="Quick navigation rail"
    >
      <div className="flex flex-col items-center gap-2.5">
        {railItems.map(({ href, label, icon: Icon, exact }) => {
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
                'w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 border',
                active
                  ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-xs'
                  : 'bg-transparent border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
            </Link>
          )
        })}

        {isAdmin && (
          <Link
            href="/admin"
            title="Admin Dashboard"
            aria-label="Admin Dashboard"
            className={clsx(
              'w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-150 border',
              pathname?.startsWith('/admin')
                ? 'bg-amber-50 border-amber-300 text-amber-700 shadow-xs'
                : 'bg-transparent border-transparent text-amber-600 hover:bg-amber-50'
            )}
          >
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="flex flex-col items-center gap-2.5">
        <Link
          href="/profile"
          title="My Profile"
          aria-label="My Profile"
          className="w-9 h-9 rounded-full bg-[#1E3A8A] text-white inline-flex items-center justify-center text-sm font-bold hover:bg-[#1D4ED8] transition-colors shadow-xs"
        >
          {initial}
        </Link>
        <Link
          href="/profile#trust"
          title="Circle of Trust"
          aria-label="Circle of Trust"
          className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 transition-colors"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  )
}
