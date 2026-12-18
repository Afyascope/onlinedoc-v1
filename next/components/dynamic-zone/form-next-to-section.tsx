import Image from "next/image";
import { IconBrandGithub, IconBrandLinkedin, IconBrandX } from "@tabler/icons-react";
import { Container } from "../container";
import { ContactForm } from "../contact/contact-form";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { strapiImage } from "@/lib/strapi/strapiImage";

type SocialLink = {
  title: string;
  href: string;
  image: string | null;
  alternativeText: string;
};

function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:|tel:)/i.test(href.trim());
}

export function FormNextToSection({
  heading,
  sub_heading,
  section,
  social_media_icon_links,
  locale,
}: {
  heading?: string;
  sub_heading?: string;
  form?: unknown;
  section?: { heading?: string; sub_heading?: string } | null;
  social_media_icon_links?: any[] | null;
  locale: string;
}) {
  const copy = getPublicUiCopy(locale);

  const socials: SocialLink[] = (Array.isArray(social_media_icon_links) ? social_media_icon_links : [])
    .flatMap((item: any) =>
      (Array.isArray(item?.link) ? item.link : [])
        .filter((link: any) => typeof link?.URL === "string" && isSafeHref(link.URL))
        .map((link: any) => ({
          title: typeof link.text === "string" && link.text.trim() ? link.text.trim() : copy.marketing.contactUs,
          href: link.URL.trim(),
          image: typeof item?.image?.url === "string" ? item.image.url : null,
          alternativeText: item?.image?.alternativeText?.trim() || "",
        })),
    );

  return (
    <section aria-label={heading || copy.marketing.contactUs} className="bg-neutral-50 py-16 md:py-24">
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-start lg:gap-14">
        <div className="max-w-xl">
          {heading ? (
            <h2 className="mt-8 text-2xl font-bold leading-9 tracking-tight text-primary sm:text-3xl">{heading}</h2>
          ) : null}
          {sub_heading ? (
            <p className="mt-4 font-secondary text-base leading-relaxed text-neutral-600 md:text-lg">{sub_heading}</p>
          ) : null}

          {section?.heading || section?.sub_heading ? (
            <div className="mt-8 rounded-2xl border border-border bg-white p-6 shadow-sm">
              {section?.heading ? (
                <h3 className="font-primary text-lg font-semibold leading-snug text-primary">{section.heading}</h3>
              ) : null}
              {section?.sub_heading ? (
                <p className="mt-2 font-secondary text-sm leading-relaxed text-neutral-600">{section.sub_heading}</p>
              ) : null}
            </div>
          ) : null}

          {socials.length > 0 ? (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {socials.map((social) => {
                const lower = social.title.toLowerCase();
                const icon =
                  lower.includes("twitter") || lower === "x" ? (
                    <IconBrandX aria-hidden="true" className="h-5 w-5" />
                  ) : lower.includes("github") ? (
                    <IconBrandGithub aria-hidden="true" className="h-5 w-5" />
                  ) : lower.includes("linkedin") ? (
                    <IconBrandLinkedin aria-hidden="true" className="h-5 w-5" />
                  ) : null;
                let imageSrc: string | null = null;
                if (social.image) {
                  try {
                    const resolved = strapiImage(social.image);
                    if (/^https?:\/\//i.test(resolved)) imageSrc = resolved;
                  } catch {
                    imageSrc = null;
                  }
                }
                const external = /^https?:\/\//i.test(social.href);
                return (
                  <a
                    key={`${social.title}-${social.href}`}
                    href={social.href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                    aria-label={social.title}
                    title={social.title}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-neutral-600 transition-colors hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  >
                    {icon ??
                      (imageSrc ? (
                        <Image
                          src={imageSrc}
                          alt={social.alternativeText}
                          width={20}
                          height={20}
                          className="h-5 w-5 object-contain"
                        />
                      ) : (
                        <span className="font-secondary text-xs font-semibold">{social.title.slice(0, 2)}</span>
                      ))}
                  </a>
                );
              })}
            </div>
          ) : null}
        </div>

        <ContactForm locale={locale} />
      </Container>
    </section>
  );
}
