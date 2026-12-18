import React from "react";
import { Link } from "next-view-transitions";
import { BlurImage } from "./blur-image";
import { strapiImage } from "@/lib/strapi/strapiImage";
import { Image } from "@/types/types";
import { cn } from "@/lib/utils";

export const Logo = ({ image, locale, className }: { image?: Image; locale?: string; className?: string }) => {
  const imageUrl = image?.url ? strapiImage(image.url) : null;

  return (
    <Link
      href={`/${locale || "en"}`}
      aria-label="OnlineDoc Healthcare home"
      className={cn(
        "relative z-20 mr-2 flex min-h-11 min-w-11 shrink-0 items-center gap-2 text-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 md:mr-4",
        className,
      )}
    >
      {imageUrl ? (
        <BlurImage
          src={imageUrl}
          alt=""
          width={image?.width ?? 200}
          height={image?.height ?? 200}
          unoptimized
          className="h-10 w-10 shrink-0 rounded-xl object-contain sm:h-12 sm:w-12"
        />
      ) : null}
      <span className="font-primary text-base font-extrabold leading-none md:text-lg lg:text-xl">
        <span className="text-primary">Online</span>
        <span className="text-brand">Doc</span>
      </span>
    </Link>
  );
};
