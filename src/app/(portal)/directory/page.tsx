import { Suspense } from 'react'
import DirectoryClient from '@/components/directory/DirectoryClient'
import { Skeleton } from '@/components/ui/index'

export const metadata = {
  title: 'Tradesperson Directory',
  description: 'Find trusted Telugu-speaking tradespeople in Halton Region & GTA',
}

export default function DirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Skeleton className="h-10 w-64 mb-6" />
          <Skeleton className="h-32 w-full mb-8 rounded-xl" />
        </div>
      }
    >
      <DirectoryClient />
    </Suspense>
  )
}
