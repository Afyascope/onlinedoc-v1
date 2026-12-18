import Image from "next/image";
import { Container } from "../container";
import { Button } from "../elements/button";
import { Link } from "next-view-transitions";
import { strapiImage } from "@/lib/strapi/strapiImage";
import { localizedPath } from "@/lib/locale-path.mjs";

interface HeroCTA {
  id?: number;
  text: string;
  URL: string;
  target?: string | null;
  variant?: "simple" | "outline" | "primary" | "muted";
}

interface HeroMedia {
  url?: string;
  alternativeText?: string | null;
}

function getSafeImageSrc(url?: string | null): string | null {
  if (!url || url.trim() !== url || url.startsWith("//")) return null;
  if (url.startsWith("/api/media/")) return url;
  if (url.startsWith("/") && !process.env.NEXT_PUBLIC_API_URL) return null;

  try {
    const resolved = strapiImage(url);
    const parsed = new URL(resolved);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? resolved : null;
  } catch {
    return null;
  }
}

export const Hero = ({
  heading,
  sub_heading,
  eyebrow,
  CTAs,
  backgroundImage,
  locale,
  isHomepageHero = false,
}: {
  heading?: string;
  sub_heading?: string;
  eyebrow?: string;
  CTAs?: HeroCTA[];
  backgroundImage?: HeroMedia | null;
  locale: string;
  isHomepageHero?: boolean;
}) => {
  if (isHomepageHero) {
    const imageSrc = getSafeImageSrc(backgroundImage?.url);
    const homepageCtas = (CTAs || [])
      .filter((cta) => typeof cta?.text === "string" && cta.text.trim() && typeof cta.URL === "string" && cta.URL.trim())
      .slice(0, 2);

    return (
      <section
        aria-labelledby={heading ? "homepage-hero-title" : undefined}
        className="relative z-40 isolate flex min-h-[640px] w-full items-center overflow-hidden bg-gradient-to-br from-[#0F2A43] via-[#123b55] to-[#0f766e] text-white md:min-h-[680px] lg:min-h-[720px]"
      >
        {imageSrc && (
          <Image
            src={imageSrc}
            alt={backgroundImage?.alternativeText?.trim() || ""}
            fill
            priority
            decoding="sync"
            quality={85}
            sizes="100vw"
            className="z-0 object-cover object-[72%_center] md:object-[65%_center]"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 bg-[linear-gradient(90deg,rgba(15,42,67,0.96)_0%,rgba(15,42,67,0.86)_38%,rgba(15,42,67,0.54)_68%,rgba(15,42,67,0.2)_100%)] max-md:bg-[linear-gradient(90deg,rgba(15,42,67,0.91)_0%,rgba(15,42,67,0.76)_100%)]"
        />
        <Container className="relative z-20 w-full py-36 md:py-40 lg:py-44">
          <div className="max-w-[760px]">
            {eyebrow && (
              <p className="mb-5 text-xs font-semibold uppercase tracking-[0.2em] text-[#a8eef0] sm:text-sm">
                {eyebrow}
              </p>
            )}
            {heading && (
              <h1
                id="homepage-hero-title"
                className="font-primary text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl"
              >
                {heading}
              </h1>
            )}
            {sub_heading && (
              <p className="mt-6 max-w-[590px] text-base leading-relaxed text-white/90 sm:text-lg md:mt-7 md:text-xl">
                {sub_heading}
              </p>
            )}
            {homepageCtas.length ? (
              <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4 md:mt-10">
                {homepageCtas.map((cta, index) => (
                  <Button
                    key={cta.id ?? cta.text}
                    as={/^https?:\/\//i.test(cta.URL.trim()) ? "a" : Link}
                    href={localizedPath(locale, cta.URL)}
                    target={cta.target || undefined}
                    rel={cta.target === "_blank" ? "noopener noreferrer" : undefined}
                    variant={index === 0 ? "primary" : "outline"}
                    className={index === 1 ? "!border-white/70 !bg-transparent !text-white hover:!border-white hover:!bg-white/15" : ""}
                  >
                    {cta.text}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        </Container>
      </section>
    );
  }

  const imageSrc = getSafeImageSrc(backgroundImage?.url);
  const safeCtas = (CTAs || [])
    .filter((cta) => typeof cta?.text === "string" && cta.text.trim() && typeof cta.URL === "string" && cta.URL.trim())
    .slice(0, 2);

  return (
    <section className="relative overflow-hidden bg-white">
      <Container className="grid grid-cols-1 items-center gap-10 pt-32 pb-16 md:pt-40 md:pb-24 lg:grid-cols-2 lg:gap-16">
        <div className="max-w-2xl">
          {eyebrow ? (
            <p className="mb-4 font-secondary text-xs font-semibold uppercase tracking-[0.16em] text-brand sm:text-sm">
              {eyebrow}
            </p>
          ) : null}
          {heading ? (
            <h1 className="font-primary text-left text-4xl font-bold leading-tight tracking-tight text-primary md:text-5xl lg:text-6xl">
              {heading}
            </h1>
          ) : null}
          {sub_heading ? (
            <p className="mt-6 max-w-xl font-secondary text-base leading-relaxed text-neutral-600 md:text-lg">
              {sub_heading}
            </p>
          ) : null}
          {safeCtas.length > 0 ? (
            <div className="mt-9 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
              {safeCtas.map((cta, index) => (
                <Button
                  key={cta.id ?? cta.text}
                  as={/^https?:\/\//i.test(cta.URL.trim()) ? "a" : Link}
                  href={localizedPath(locale, cta.URL)}
                  target={cta.target || undefined}
                  rel={cta.target === "_blank" ? "noopener noreferrer" : undefined}
                  variant={cta.variant || (index === 0 ? "primary" : "outline")}
                >
                  {cta.text}
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        {imageSrc ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-neutral-100 shadow-sm">
            <Image
              src={imageSrc}
              alt={backgroundImage?.alternativeText?.trim() || ""}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        ) : null}
      </Container>
    </section>
  );
};
