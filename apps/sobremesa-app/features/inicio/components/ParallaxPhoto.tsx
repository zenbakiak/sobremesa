import type { DetailedHTMLProps, HTMLAttributes } from "react";
import { getImageProps } from "next/image";

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- how React types a custom element
  namespace JSX {
    interface IntrinsicElements {
      "img-auto-parallax": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        srcset?: string;
        sizes?: string;
        alt?: string;
        loading?: "eager" | "lazy";
        "trigger-target"?: string;
      };
    }
  }
}

/** A slide's photo with depth and parallax (<img-auto-parallax>, registered by useHeroParallax), laid over the
 *  slide's next/image once the effect is ready, so the first paint (LCP) is still that image. Same optimized URLs
 *  and sizes as next/image: the browser takes the photo from its cache, and being same-origin the element reads its
 *  pixels without a second download. The veil and the text sit above it, so it follows the pointer over the whole
 *  page (on touch screens, tilt and scroll). */
export function ParallaxPhoto({ src }: { src: string }) {
  const { props } = getImageProps({ src, alt: "", fill: true, sizes: "100vw", loading: "eager" });
  return (
    <img-auto-parallax
      src={props.src}
      srcset={props.srcSet}
      sizes={props.sizes}
      alt=""
      loading="eager"
      trigger-target="document"
      className="absolute inset-0 block size-full object-cover"
    />
  );
}
