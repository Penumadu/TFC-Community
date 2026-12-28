import ChildcareDetailClient from '@/components/childcare/ChildcareDetailClient'

export const metadata = {
  title: 'Childcare Provider Details',
  description: 'View childcare provider verification, dietary preferences, reviews, and connect safely.',
}

export default async function ChildcareDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ChildcareDetailClient id={id} />
}
