import React from "react";
import { Link } from "next-view-transitions";
import { MediaImage } from "./ui/media-image";
import { Image } from "@/types/types";
import { cn } from "@/lib/utils";

export const Logo = ({ image, locale, className }: { image?: Image; locale?: string; className?: string }) => {
  return (
    <Link
      href={`/${locale || "en"}`}
      aria-label="OnlineDoc Healthcare home"
      className={cn(
        "relative z-20 mr-2 flex min-h-11 min-w-11 shrink-0 items-center gap-2 text-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 md:mr-4",
        className,
      )}
    >
      {image?.url ? (
        <MediaImage
          src={image.url}
          alt=""
          sizes="48px"
          unoptimized
          fallback={null}
          className="h-10 w-10 shrink-0 rounded-xl sm:h-12 sm:w-12"
          imageClassName="object-contain"
        />
      ) : null}
      <span className="font-primary text-base font-extrabold leading-none md:text-lg lg:text-xl">
        <span className="text-primary">Online</span>
        <span className="text-brand">Doc</span>
      </span>
    </Link>
  );
};
