'use client'

import { useState } from 'react'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import { Card, Badge } from '@/components/ui/index'
import { CheckCircle, XCircle, ExternalLink } from 'lucide-react'
import { db } from '@/lib/firebase/client'
import { doc, updateDoc } from 'firebase/firestore'
import { formatVenueTypeLabel, type Venue } from '@/lib/types/domain'

interface ModerationTableProps {
  venues: Venue[]
  onUpdated?: () => Promise<void> | void
}

export default function ModerationTable({ venues, onUpdated }: ModerationTableProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleDecision = async (venueId: string, approve: boolean) => {
    setLoadingId(venueId)
    setError(null)
    try {
      const now = new Date().toISOString()
      if (approve) {
        await updateDoc(doc(db, 'venues', venueId), {
          admin_verified: true,
          is_active: true,
          updated_at: now,
        })
      } else {
        await updateDoc(doc(db, 'venues', venueId), {
          admin_verified: false,
          is_active: false,
          rejected_at: now,
          rejection_reason: 'Rejected by administrator during moderation review.',
          updated_at: now,
        })
      }
      await onUpdated?.()
    } catch (err) {
      console.error('Failed to moderate venue:', err)
      setError(err instanceof Error ? err.message : 'Failed to update venue.')
    } finally {
      setLoadingId(null)
    }
  }

  if (venues.length === 0) {
    return (
      <Card className="p-8 text-center bg-white/[0.03]">
        <CheckCircle className="w-12 h-12 text-success mx-auto mb-3 opacity-60" />
        <h3 className="text-text font-medium text-lg">All Caught Up!</h3>
        <p className="text-text-muted text-sm mt-1">There are no pending venues to moderate.</p>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="bg-danger/10 text-danger border border-danger/20 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/[0.04] border-b border-white/[0.08]">
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">Venue</th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">City</th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">Type</th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">Capacity</th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {venues.map((venue) => (
                <tr key={venue.id} className="hover:bg-white/[0.04] transition-colors">
                  <td className="px-6 py-4">
                    <Link
                      href={`/venues/${venue.id}`}
                      className="font-medium text-text hover:text-secondary inline-flex items-center gap-1"
                    >
                      {venue.name}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                    {venue.address && (
                      <div className="text-xs text-text-muted mt-0.5">{venue.address}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-text-muted">{venue.city}</td>
                  <td className="px-6 py-4">
                    <Badge variant="teal">{formatVenueTypeLabel(venue.venue_type)}</Badge>
                  </td>
                  <td className="px-6 py-4 text-sm text-text-muted">
                    {venue.max_capacity ?? '—'}
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={loadingId === venue.id}
                        onClick={() => void handleDecision(venue.id, true)}
                        leftIcon={<CheckCircle className="w-4 h-4" />}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={loadingId === venue.id}
                        onClick={() => void handleDecision(venue.id, false)}
                        leftIcon={<XCircle className="w-4 h-4 text-danger" />}
                      >
                        Reject
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
