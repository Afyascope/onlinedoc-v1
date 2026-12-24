"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { IconPhotoOff } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { resolveMediaUrl } from "@/lib/media/media-url";

type ImageState = "loading" | "loaded" | "error";

export interface MediaImageProps {
  src?: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  quality?: number;
  unoptimized?: boolean;
  className?: string;
  imageClassName?: string;
  fallback?: React.ReactNode;
  fallbackIconSize?: number;
  onError?: () => void;
}

export function MediaImage({
  src,
  alt,
  sizes = "100vw",
  priority = false,
  quality,
  unoptimized,
  className,
  imageClassName,
  fallback,
  fallbackIconSize = 24,
  onError,
}: MediaImageProps) {
  const resolvedSrc = resolveMediaUrl(src);
  const imgRef = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<{ src: string; state: ImageState }>({
    src: resolvedSrc ?? "",
    state: "loading",
  });

  const state: ImageState =
    !resolvedSrc || status.src !== resolvedSrc ? "loading" : status.state;

  useEffect(() => {
    if (!resolvedSrc) return;
    const node = imgRef.current;
    if (!node?.complete) return;
    setStatus({ src: resolvedSrc, state: node.naturalWidth > 0 ? "loaded" : "error" });
  }, [resolvedSrc]);

  const failed = !resolvedSrc || state === "error";
  const defaultFallback = alt.trim() ? (
    <IconPhotoOff size={fallbackIconSize} stroke={1.5} aria-hidden="true" />
  ) : null;
  const fallbackContent = fallback === undefined ? defaultFallback : fallback;

  return (
    <span className={cn("relative block overflow-hidden", className)}>
      {resolvedSrc && state !== "error" ? (
        <span
          aria-hidden="true"
          className={cn(
            "media-skeleton pointer-events-none absolute inset-0 bg-[#E9F0EF]",
            !priority && "z-10",
            state === "loaded" && "opacity-0",
          )}
        />
      ) : null}

      {resolvedSrc && state !== "error" ? (
        <Image
          ref={imgRef}
          src={resolvedSrc}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          quality={quality}
          unoptimized={unoptimized}
          onLoad={() => setStatus({ src: resolvedSrc, state: "loaded" })}
          onError={() => {
            setStatus({ src: resolvedSrc, state: "error" });
            onError?.();
          }}
          className={cn("object-cover", imageClassName)}
        />
      ) : null}

      {failed && fallbackContent !== null ? (
        <span
          role={alt.trim() ? "img" : undefined}
          aria-label={alt.trim() || undefined}
          className={cn(
            "absolute inset-0 z-20 flex items-center justify-center",
            fallback === undefined && "bg-[#F1F5F4] text-[#64748B] ring-1 ring-inset ring-[#DCE5E4]",
          )}
        >
          {fallbackContent}
        </span>
      ) : null}
    </span>
  );
}
