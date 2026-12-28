import { Suspense } from 'react'
import VenuesClient from '@/components/venues/VenuesClient'
import { Skeleton } from '@/components/ui/index'

export const metadata = {
  title: 'Community Venues',
  description: 'Find community halls, temples, and event spaces in Halton Region & GTA',
}

export default function VenuesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Skeleton className="h-10 w-64 mb-6" />
          <Skeleton className="h-32 w-full mb-8 rounded-xl" />
        </div>
      }
    >
      <VenuesClient />
    </Suspense>
  )
}
