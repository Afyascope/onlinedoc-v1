import { Link } from "next-view-transitions";
import { Container } from "../container";
import { Button } from "../elements/button";
import { localizedPath } from "@/lib/locale-path.mjs";

type CtaItem = {
  id?: number | string;
  text?: string;
  URL?: string;
  target?: string | null;
  variant?: "simple" | "outline" | "primary" | "muted";
};

export const CTA = ({
  heading,
  sub_heading,
  CTAs,
  locale,
}: {
  heading?: string;
  sub_heading?: string;
  CTAs?: CtaItem[] | null;
  locale: string;
}) => {
  const safeCtas = (Array.isArray(CTAs) ? CTAs : [])
    .filter((cta) => typeof cta?.text === "string" && cta.text.trim() && typeof cta.URL === "string" && cta.URL.trim())
    .slice(0, 3);

  if (!heading && !sub_heading && safeCtas.length === 0) return null;

  return (
    <section aria-label={heading || undefined} className="border-y border-border bg-brand-50 py-16 md:py-20">
      <Container className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          {heading ? (
            <h2 className="font-primary text-3xl font-bold leading-tight tracking-tight text-primary md:text-4xl">
              {heading}
            </h2>
          ) : null}
          {sub_heading ? (
            <p className="mt-4 font-secondary text-base leading-relaxed text-neutral-700 md:text-lg">{sub_heading}</p>
          ) : null}
        </div>

        {safeCtas.length > 0 ? (
          <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
            {safeCtas.map((cta, index) => {
              const href = localizedPath(locale, cta.URL as string);
              const external = /^https?:\/\//i.test((cta.URL as string).trim());
              const target = cta.target === "_blank" ? "_blank" : undefined;
              if (external) {
                return (
                  <Button
                    key={cta.id ?? cta.text ?? index}
                    as="a"
                    href={href}
                    target={target}
                    rel={target === "_blank" ? "noopener noreferrer" : undefined}
                    variant={cta.variant || (index === 0 ? "primary" : "outline")}
                    className="w-full sm:w-auto"
                  >
                    {cta.text}
                  </Button>
                );
              }
              return (
                <Button
                  key={cta.id ?? cta.text ?? index}
                  as={Link}
                  href={href}
                  target={target}
                  rel={target === "_blank" ? "noopener noreferrer" : undefined}
                  variant={cta.variant || (index === 0 ? "primary" : "outline")}
                  className="w-full sm:w-auto"
                >
                  {cta.text}
                </Button>
              );
            })}
          </div>
        ) : null}
      </Container>
    </section>
  );
};
