import { Container } from "../container";
import { MediaImage } from "@/components/ui/media-image";

type BrandLogo = {
  id?: number | string;
  company?: string;
  image?: {
    url?: string;
    alternativeText?: string | null;
  } | null;
};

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
    .filter((logo) => typeof logo?.image?.url === "string" && logo.image.url.trim().length > 0);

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
            {safeLogos.map((logo, index) => (
              <li key={logo.id ?? index} className="flex h-16 items-center">
                <MediaImage
                  src={logo.image?.url}
                  alt={logo.image?.alternativeText?.trim() || logo.company?.trim() || ""}
                  sizes="180px"
                  className="h-12 w-[140px] sm:w-[180px]"
                  imageClassName="object-contain"
                />
              </li>
            ))}
          </ul>
        ) : null}
      </Container>
    </section>
  );
};
