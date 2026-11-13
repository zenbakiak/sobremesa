import { ReviewMemoryView } from "@/features/plataforma/moderacion/components/ReviewMemoryView";

export default async function ReviewMemoryPage({ params }: { params: Promise<{ id: string }> }) {
  return <ReviewMemoryView id={(await params).id} />;
}
