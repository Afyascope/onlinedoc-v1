import Image from "next/image";
import { Container } from "../container";
import { strapiImage } from "@/lib/strapi/strapiImage";

type BrandLogo = {
  id?: number | string;
  company?: string;
  image?: {
    url?: string;
    alternativeText?: string | null;
  } | null;
};

function safeImageSrc(url?: string): string | null {
  if (!url) return null;
  try {
    const resolved = strapiImage(url);
    return /^https?:\/\//i.test(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

export const Brands = ({
  heading,
  sub_heading,
  logos,
}: {
  heading?: string;
  sub_heading?: string;
  logos?: BrandLogo[] | null;
}) => {
  const safeLogos = (Array.isArray(logos) ? logos : [])
    .map((logo) => ({ logo, src: safeImageSrc(logo?.image?.url) }))
    .filter((item) => Boolean(item.src));

  if (!heading && !sub_heading && safeLogos.length === 0) return null;

  return (
    <section aria-label={heading || undefined} className="border-y border-border bg-neutral-50 py-14 md:py-16">
      <Container>
        {(heading || sub_heading) && (
          <header className="max-w-3xl">
            {heading ? (
              <h2 className="font-primary text-2xl font-semibold leading-tight tracking-tight text-primary md:text-3xl">
                {heading}
              </h2>
            ) : null}
            {sub_heading ? (
              <p className="mt-3 font-secondary text-base leading-relaxed text-neutral-600">{sub_heading}</p>
            ) : null}
          </header>
        )}

        {safeLogos.length > 0 ? (
          <ul className="mt-8 flex flex-wrap items-center gap-x-10 gap-y-6">
            {safeLogos.map(({ logo, src }, index) => (
              <li key={logo.id ?? index} className="flex h-16 items-center">
                <Image
                  src={src as string}
                  alt={logo.image?.alternativeText?.trim() || logo.company?.trim() || ""}
                  width={180}
                  height={64}
                  loading="lazy"
                  className="h-12 w-auto max-w-[180px] object-contain"
                />
              </li>
            ))}
          </ul>
        ) : null}
      </Container>
    </section>
  );
};
