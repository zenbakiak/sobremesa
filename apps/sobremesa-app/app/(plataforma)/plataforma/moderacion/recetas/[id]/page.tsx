import { ReviewRecipePreview } from "./preview";

// A server page only to read `params`: under cacheComponents a client page can't be prerendered (PRD-22).
export default async function ReviewRecipePage({ params }: { params: Promise<{ id: string }> }) {
  return <ReviewRecipePreview id={(await params).id} />;
}
