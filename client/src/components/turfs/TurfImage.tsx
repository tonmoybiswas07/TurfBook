"use client";

import { useState } from "react";
import { ImageIcon } from "@/components/ui/Icons";

interface TurfImageProps {
  src?: string | null;
  /** Use an empty string when the image is decorative (e.g. inside a card). */
  alt: string;
  /** Sizing classes (typically "h-full w-full"). */
  className?: string;
  /** Load immediately instead of lazily (used for the main detail photo). */
  priority?: boolean;
}

/**
 * Displays a turf photo with a graceful branded fallback when there is no
 * image, or the owner-entered URL fails to load.
 *
 * A plain <img> is intentional: turf owners can enter any https image host,
 * which `next/image` cannot optimise without a fixed remote-host allow-list.
 */
export function TurfImage({
  src,
  alt,
  className = "",
  priority = false,
}: TurfImageProps) {
  // Remember which URL failed instead of a boolean, so a new `src` (for
  // example when switching gallery photos) automatically gets a fresh try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = !src || failedSrc === src;

  const altText = alt.trim();

  if (failed) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-navy-700 via-navy-800 to-navy-900 ${className}`}
        {...(altText
          ? { role: "img", "aria-label": `${altText} (image unavailable)` }
          : { "aria-hidden": true })}
      >
        <span aria-hidden className="bg-pitch-grid absolute inset-0 opacity-70" />
        <span className="relative grid size-12 place-items-center rounded-2xl border border-pitch-400/25 bg-pitch-400/10 text-pitch-400 sm:size-14">
          <ImageIcon className="size-5 sm:size-6" />
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={altText}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`object-cover ${className}`}
    />
  );
}
