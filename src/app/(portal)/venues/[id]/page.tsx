import VenueDetailClient from '@/components/venues/VenueDetailClient'

export const metadata = {
  title: 'Venue Details',
  description: 'View venue capacity, vegetarian kitchen amenities, pricing, and reviews.',
}

export default async function VenueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <VenueDetailClient id={id} />
}
