'use client'

import { useEffect, useState } from 'react'
import { Bookmark, Check, Share2 } from 'lucide-react'
import { getPreference, setPreference } from '@/lib/db/offline'
import Button from '@/components/ui/Button'

export interface SavedBookmark {
  id: string
  type: 'tradesperson' | 'venue' | 'childcare'
  title: string
  subtitle?: string
  href: string
  saved_at: string
}

const BOOKMARKS_KEY = 'saved_bookmarks'

export async function loadSavedBookmarks(): Promise<SavedBookmark[]> {
  return getPreference<SavedBookmark[]>(BOOKMARKS_KEY, [])
}

export async function removeSavedBookmark(type: SavedBookmark['type'], id: string): Promise<SavedBookmark[]> {
  const existing = await loadSavedBookmarks()
  const next = existing.filter((b) => !(b.type === type && b.id === id))
  await setPreference(BOOKMARKS_KEY, next)
  return next
}

interface SaveShareButtonsProps {
  id: string
  type: SavedBookmark['type']
  title: string
  subtitle?: string
  href: string
}

export default function SaveShareButtons({
  id,
  type,
  title,
  subtitle,
  href,
}: SaveShareButtonsProps) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    loadSavedBookmarks()
      .then((list) => {
        if (!active) return
        setSaved(list.some((b) => b.type === type && b.id === id))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id, type])

  const handleToggleSave = async () => {
    try {
      const existing = await loadSavedBookmarks()
      const exists = existing.some((b) => b.type === type && b.id === id)
      const next = exists
        ? existing.filter((b) => !(b.type === type && b.id === id))
        : [
            {
              id,
              type,
              title,
              subtitle,
              href,
              saved_at: new Date().toISOString(),
            },
            ...existing,
          ]
      await setPreference(BOOKMARKS_KEY, next)
      setSaved(!exists)
    } catch {
      // ignore IndexedDB errors in restricted contexts
    }
  }

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${href}` : href
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title,
          text: subtitle ? `${title} — ${subtitle}` : title,
          url: shareUrl,
        })
        return
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      // user cancelled share dialog or clipboard denied
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant={saved ? 'secondary' : 'outline'}
        size="sm"
        leftIcon={<Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />}
        onClick={() => void handleToggleSave()}
        aria-pressed={saved}
      >
        {saved ? 'Saved' : 'Save'}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        leftIcon={copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Share2 className="w-3.5 h-3.5" />}
        onClick={() => void handleShare()}
      >
        {copied ? 'Link Copied' : 'Share'}
      </Button>
    </div>
  )
}
