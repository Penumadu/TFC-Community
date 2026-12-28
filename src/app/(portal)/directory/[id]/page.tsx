import TradespersonDetailClient from '@/components/directory/TradespersonDetailClient'

export const metadata = {
  title: 'Tradesperson Details',
  description: 'View tradesperson details, pricing guidance, reviews, and connect safely.',
}

export default async function TradespersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TradespersonDetailClient id={id} />
}
