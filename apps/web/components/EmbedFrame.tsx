import type { Embed } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

// Fixed heights for players that don't scale by aspect ratio (YouTube, Vimeo and Facebook video use 16:9 in CSS).
const HEIGHT: Partial<Record<Embed["provider"], number>> = { instagram: 640, tiktok: 740, x: 520, spotify: 352, soundcloud: 166 };

/** The server only stores `src` for known providers (server/embeds), so it's safe as an iframe URL. */
export default function EmbedFrame({ embed }: { embed: Embed }) {
  return (
    <iframe
      className={`embed ${embed.provider}${embed.src.includes("/plugins/video.php") ? " video" : ""}`}
      src={embed.src}
      title={t("embed.title", { provider: t(`embed.${embed.provider}`) })}
      style={HEIGHT[embed.provider] ? { height: HEIGHT[embed.provider] } : undefined}
      loading="lazy"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
    />
  );
}
