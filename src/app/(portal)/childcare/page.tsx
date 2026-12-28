import { Suspense } from 'react'
import ChildcareClient from '@/components/childcare/ChildcareClient'
import { Skeleton } from '@/components/ui/index'

export const metadata = {
  title: 'Childcare Network',
  description: 'Find trusted, VSC-verified childcare providers in your community',
}

export default function ChildcarePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Skeleton className="h-10 w-64 mb-6" />
          <Skeleton className="h-32 w-full mb-8 rounded-xl" />
        </div>
      }
    >
      <ChildcareClient />
    </Suspense>
  )
}
