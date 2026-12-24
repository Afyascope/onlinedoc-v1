"use client";
import { MediaImage } from "@/components/ui/media-image";
import React, { useEffect, useRef, useState } from "react";
import {
  motion,
  useTransform,
  AnimatePresence,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { IconUser } from "@tabler/icons-react";
import { strapiImage } from "@/lib/strapi/strapiImage";

export interface AnimatedTooltipImage {
  url?: string | null;
  alternativeText?: string | null;
}

export interface AnimatedTooltipItem {
  id: number;
  firstname: string;
  lastname: string;
  job: string;
  image?: AnimatedTooltipImage | null;
}

function resolveImageSrc(image?: AnimatedTooltipImage | null): string | null {
  const url = image?.url;
  if (typeof url !== "string" || url.trim().length === 0) return null;

  try {
    return strapiImage(url);
  } catch {
    return null;
  }
}

export const AnimatedTooltip = ({
  items,
}: {
  items: AnimatedTooltipItem[];
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const warnedMissingImageIds = useRef(new Set<number>());

  useEffect(() => {
    for (const item of items) {
      if (resolveImageSrc(item.image) || warnedMissingImageIds.current.has(item.id)) {
        continue;
      }

      warnedMissingImageIds.current.add(item.id);
      console.warn(
        `[AnimatedTooltip] User ${item.id} has no image relation. Rendering a neutral avatar placeholder; assign an image in Strapi to resolve this.`
      );
    }
  }, [items]);

  const springConfig = { stiffness: 100, damping: 5 };
  const x = useMotionValue(0);
  
  const rotate = useSpring(
    useTransform(x, [-100, 100], [-45, 45]),
    springConfig
  );
  
  const translateX = useSpring(
    useTransform(x, [-100, 100], [-50, 50]),
    springConfig
  );

  const handleMouseMove = (event: React.MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(event.clientX - rect.left - rect.width / 2);
  };

  return (
    <>
      {items.map((item) => {
        const imageSrc = resolveImageSrc(item.image);

        return (
          <div
            className="-mr-4 relative group"
            key={item.id}
            onMouseEnter={() => setHoveredIndex(item.id)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <AnimatePresence mode="popLayout">
              {hoveredIndex === item.id && (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.6 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: {
                      type: "spring",
                      stiffness: 260,
                      damping: 10,
                    },
                  }}
                  exit={{ opacity: 0, y: 20, scale: 0.6 }}
                  style={{
                    translateX: translateX,
                    rotate: rotate,
                    whiteSpace: "nowrap",
                  }}
                  className="absolute -top-16 -left-1/2 translate-x-1/2 flex text-xs flex-col items-center justify-center rounded-md bg-primary z-50 shadow-xl px-4 py-2"
                >
                  <div className="absolute inset-x-10 z-30 w-[20%] -bottom-px bg-gradient-to-r from-transparent via-brand to-transparent h-px " />
                  <div className="absolute left-10 w-[40%] z-30 -bottom-px bg-gradient-to-r from-transparent via-blue-500 to-transparent h-px " />
                  
                  <div className="font-bold text-white relative z-30 text-base">
                    {`${item.firstname} ${item.lastname}`}
                  </div>
                  <div className="text-gray-300 text-xs">{item.job}</div>
                </motion.div>
              )}
            </AnimatePresence>
            {imageSrc ? (
              <span onMouseMove={handleMouseMove} className="inline-flex">
                <MediaImage
                  src={imageSrc}
                  alt={item.image?.alternativeText || "Team member"}
                  sizes="56px"
                  className="h-14 w-14 rounded-full border-2 border-primary transition duration-500 group-hover:z-30 group-hover:scale-105"
                  imageClassName="object-cover object-top"
                  fallback={
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                      <IconUser className="h-7 w-7" stroke={1.75} aria-hidden="true" />
                    </span>
                  }
                />
              </span>
            ) : (
              <div
                onMouseMove={handleMouseMove}
                role="img"
                aria-label={item.image?.alternativeText || "Team member avatar"}
                className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-primary bg-neutral-100 text-neutral-500 transition duration-500 group-hover:z-30 group-hover:scale-105"
              >
                <IconUser className="h-7 w-7" stroke={1.75} aria-hidden="true" />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};
