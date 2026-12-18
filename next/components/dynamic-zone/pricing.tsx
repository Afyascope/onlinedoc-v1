import { Link } from "next-view-transitions";
import { IconCheck } from "@tabler/icons-react";
import { Container } from "../container";
import { Button } from "../elements/button";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { localizedPath } from "@/lib/locale-path.mjs";

type Perk = {
  text?: string;
};

type PlanCTA = {
  text?: string;
  URL?: string;
  target?: string | null;
  variant?: "simple" | "outline" | "primary" | "muted";
};

type Plan = {
  id?: number | string;
  name?: string;
  price?: number;
  sub_text?: string;
  description?: string;
  featured?: boolean;
  perks?: Perk[] | null;
  additional_perks?: Perk[] | null;
  CTA?: PlanCTA | null;
};

const CONSULTATION_PATH = "/dashboard/patient/consultations/new";

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export const Pricing = ({
  heading,
  sub_heading,
  plans,
  locale,
}: {
  heading?: string;
  sub_heading?: string;
  plans?: Plan[] | null;
  locale: string;
}) => {
  const copy = getPublicUiCopy(locale).marketing;
  const safePlans = (Array.isArray(plans) ? plans : []).filter(
    (plan) => typeof plan?.name === "string" && plan.name.trim().length > 0,
  );

  if (!heading && !sub_heading && safePlans.length === 0) return null;

  return (
    <section aria-label={heading || undefined} className="bg-white py-16 md:py-24">
      <Container>
        {(heading || sub_heading) && (
          <header className="max-w-3xl">
            {heading ? (
              <h2 className="font-primary text-3xl font-bold leading-tight tracking-tight text-primary md:text-4xl">
                {heading}
              </h2>
            ) : null}
            {sub_heading ? (
              <p className="mt-4 font-secondary text-base leading-relaxed text-neutral-600 md:text-lg">
                {sub_heading}
              </p>
            ) : null}
          </header>
        )}

        {safePlans.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {safePlans.map((plan, index) => {
              const perks = [...(plan.perks || []), ...(plan.additional_perks || [])].filter(
                (perk) => typeof perk?.text === "string" && perk.text.trim().length > 0,
              );
              const rawCtaUrl =
                typeof plan.CTA?.URL === "string" && plan.CTA.URL.trim().length > 0
                  ? plan.CTA.URL.trim()
                  : CONSULTATION_PATH;
              const href = localizedPath(locale, rawCtaUrl);
              const external = isExternalUrl(rawCtaUrl);
              const target = plan.CTA?.target === "_blank" ? "_blank" : undefined;
              const ctaLabel =
                typeof plan.CTA?.text === "string" && plan.CTA.text.trim().length > 0
                  ? plan.CTA.text
                  : copy.bookConsultation;
              const price =
                typeof plan.price === "number" && Number.isFinite(plan.price)
                  ? plan.price.toLocaleString(locale === "sw" ? "sw-KE" : "en-KE")
                  : null;
              const description = plan.sub_text || plan.description;

              return (
                <article
                  key={plan.id ?? plan.name ?? index}
                  className={
                    plan.featured
                      ? "flex h-full flex-col rounded-2xl border-2 border-brand bg-white p-6 shadow-md md:p-7"
                      : "flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm md:p-7"
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-primary text-xl font-semibold leading-snug text-primary">{plan.name}</h3>
                    {plan.featured ? (
                      <span className="shrink-0 rounded-full bg-brand-50 px-3 py-1 font-secondary text-xs font-semibold text-brand">
                        {copy.recommended}
                      </span>
                    ) : null}
                  </div>

                  {description ? (
                    <p className="mt-2 font-secondary text-sm leading-relaxed text-neutral-600">{description}</p>
                  ) : null}

                  {price !== null ? (
                    <p className="mt-5 flex items-baseline gap-1.5 font-secondary text-neutral-600">
                      <span className="text-base font-medium">KSh</span>
                      <span className="font-primary text-3xl font-bold leading-none text-primary">{price}</span>
                    </p>
                  ) : null}

                  <div className="mt-6">
                    {external ? (
                      <Button
                        as="a"
                        href={href}
                        target={target}
                        rel={target === "_blank" ? "noopener noreferrer" : undefined}
                        variant={plan.featured ? "primary" : "outline"}
                        className="w-full"
                      >
                        {ctaLabel}
                      </Button>
                    ) : (
                      <Button
                        as={Link}
                        href={href}
                        target={target}
                        rel={target === "_blank" ? "noopener noreferrer" : undefined}
                        variant={plan.featured ? "primary" : "outline"}
                        className="w-full"
                      >
                        {ctaLabel}
                      </Button>
                    )}
                  </div>

                  {perks.length > 0 ? (
                    <ul className="mt-7 flex flex-1 flex-col gap-3 border-t border-border pt-6">
                      {perks.map((perk, perkIndex) => (
                        <li key={`${perk.text}-${perkIndex}`} className="flex items-start gap-3">
                          <span
                            aria-hidden="true"
                            className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand"
                          >
                            <IconCheck className="h-3.5 w-3.5" stroke={2.5} />
                          </span>
                          <span className="font-secondary text-sm leading-snug text-neutral-700">{perk.text}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
      </Container>
    </section>
  );
};
