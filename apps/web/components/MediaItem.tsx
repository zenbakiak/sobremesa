"use client";

import { mediaType } from "@/lib/stats";
import { t } from "@/lib/i18n";
import { Heart, track } from "./Stats";

/** A photo, audio, video or PDF with its caption and heart. Opening or playing it counts as a view. */
export default function MediaItem({ target, file, url, thumb, title, description, tags }: {
  target: string; file: string; url: string; thumb?: string; title?: string; description?: string; tags?: string[] | null;
}) {
  const seen = () => track("view", [target]);
  const type = mediaType(file);
  return (
    <figure className="media-item">
      {type === "image" && (
        <a href={url} target="_blank" rel="noopener" onClick={seen}><img src={thumb ?? url} alt={title || ""} loading="lazy" /></a>
      )}
      {type === "audio" && <audio controls preload="none" src={url} onPlay={seen} />}
      {type === "video" && <video controls preload="metadata" src={url} onPlay={seen} />}
      {(type === "pdf" || type === "file") && (
        <a className="file-link" href={url} target="_blank" rel="noopener" onClick={seen}>
          {t(type === "pdf" ? "media.openPdf" : "media.open")}
        </a>
      )}
      <figcaption>
        {title && <strong>{title}</strong>}
        {description && <p>{description}</p>}
        {!!tags?.length && <span className="chips">{tags.map((x) => <span key={x} className="chip">#{x}</span>)}</span>}
        <Heart target={target} />
      </figcaption>
    </figure>
  );
}
