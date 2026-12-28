'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { WifiOff, ArrowLeft, RefreshCw, Users, Building2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import { offlineDB, type OfflineTradesperson, type OfflineVenue } from '@/lib/db/offline'
import { useT } from '@/lib/i18n/LanguageContext'

export default function OfflinePage() {
  const { t } = useT()
  const [cachedTrades, setCachedTrades] = useState<OfflineTradesperson[]>([])
  const [cachedVenues, setCachedVenues] = useState<OfflineVenue[]>([])

  useEffect(() => {
    let active = true
    Promise.all([
      offlineDB.tradespeople.limit(5).toArray(),
      offlineDB.venues.limit(5).toArray(),
    ])
      .then(([trades, venues]) => {
        if (!active) return
        setCachedTrades(trades)
        setCachedVenues(venues)
      })
      .catch(() => {
        // IndexedDB may be unavailable in restricted contexts
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="min-h-dvh bg-bg flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full text-center animate-fade-in">
        <div className="w-24 h-24 rounded-full bg-secondary/10 flex items-center justify-center mx-auto mb-6">
          <WifiOff className="w-10 h-10 text-secondary" aria-hidden="true" />
        </div>

        <div className="w-12 h-12 rounded-xl bg-gradient-teal flex items-center justify-center mx-auto mb-4">
          <span className="text-white font-heading font-bold text-xl">T</span>
        </div>

        <h1 className="font-heading text-3xl font-bold text-text mb-3">
          {t('offline.title')}
        </h1>
        <p className="text-text-muted text-lg leading-relaxed mb-8">
          {t('offline.subtitle')}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
          <Button
            variant="primary"
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={() => window.location.reload()}
          >
            {t('offline.retry')}
          </Button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 text-[17px] font-semibold rounded-md border-2 border-primary text-primary-dark hover:bg-primary hover:text-white transition-all"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {t('offline.go_home')}
          </Link>
        </div>

        <div className="bg-gradient-card rounded-card border border-white/[0.08] p-5 text-left shadow-card">
          <h2 className="font-semibold text-text mb-3 text-sm">
            {t('offline.cached_content')}
          </h2>

          {cachedTrades.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary uppercase tracking-wide mb-2">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                {t('nav.directory')} ({cachedTrades.length})
              </div>
              <ul className="space-y-1.5 text-sm">
                {cachedTrades.map((item) => (
                  <li key={item.id} className="flex items-center justify-between text-text">
                    <span className="truncate font-medium">
                      {item.business_name || item.display_name}
                    </span>
                    <span className="text-xs text-text-muted ml-2">
                      {item.halton_town || 'Halton'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cachedVenues.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary uppercase tracking-wide mb-2">
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t('nav.venues')} ({cachedVenues.length})
              </div>
              <ul className="space-y-1.5 text-sm">
                {cachedVenues.map((venue) => (
                  <li key={venue.id} className="flex items-center justify-between text-text">
                    <span className="truncate font-medium">{venue.name}</span>
                    <span className="text-xs text-text-muted ml-2">{venue.city}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cachedTrades.length === 0 && cachedVenues.length === 0 && (
            <ul className="text-sm text-text-muted space-y-1.5">
              <li>✓ Recently viewed tradesperson profiles</li>
              <li>✓ Venue listings you&apos;ve browsed</li>
              <li>✓ Your saved language preferences</li>
            </ul>
          )}

          <p className="text-xs text-text-muted mt-3 border-t border-white/[0.08] pt-3">
            Any actions you take while offline will be queued and synced automatically when you reconnect.
          </p>
        </div>
      </div>
    </main>
  )
}
