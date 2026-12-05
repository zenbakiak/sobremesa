import { shareImage } from "@/lib/share-image/share-image";

// The site's share image (lib/site-meta.ts siteImage); nothing here varies per request, so the build prerenders it.
export function GET() {
  return shareImage();
}
