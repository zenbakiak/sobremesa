import { MemoryEditRedirect } from "@/features/plataforma/components/MemoryEditRedirect";

export default async function EditMemoryPage({ params }: { params: Promise<{ id: string }> }) {
  return <MemoryEditRedirect id={(await params).id} />;
}
