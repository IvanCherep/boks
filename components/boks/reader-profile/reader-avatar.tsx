"use client";

import { useState } from "react";
import { authorPhotoAvatar } from "./catalog";
import { readerAvatarSrc, readerInitials, type ReaderLook } from "./identity";

/**
 * A reader's circle: a house avatar, an author's page photo (always in the
 * house black and white), or their initials. A picture that fails to load
 * falls back to the initials rather than a broken image.
 */
export function ReaderAvatar({ look, size, className = "" }: { look: ReaderLook; size: "small" | "large"; className?: string }) {
  const src = readerAvatarSrc(look, size);
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = src && failed !== src;
  const kind = look.avatar === authorPhotoAvatar ? "photo" : showImage ? "house" : "initials";
  return (
    <span className={`reader-avatar reader-avatar--${size} reader-avatar--${kind} ${className}`} aria-hidden="true">
      {showImage
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} />
        : <span translate="no">{readerInitials(look)}</span>}
    </span>
  );
}
