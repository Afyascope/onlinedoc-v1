import React from "react";
import { Logo } from "@/components/logo";
import { Link } from "next-view-transitions";
import { FaXTwitter, FaLinkedin, FaGithub, FaInstagram, FaFacebook } from "react-icons/fa6";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { localizedPath } from "@/lib/locale-path.mjs";

export const Footer = ({ data, locale }: { data: any; locale: string }) => {
  const copy = getPublicUiCopy(locale).footer;

  return (
    <footer className="relative border-t border-border bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-5 py-12 text-sm text-neutral-600 md:flex-row md:justify-between md:gap-16 md:px-10 md:py-16">
        <div className="max-w-sm">
          <Logo locale={locale} image={data?.logo?.image} className="mb-4 ml-0" />
          {data?.description ? (
            <p className="font-secondary text-sm leading-6 text-neutral-600">{data.description}</p>
          ) : null}
          {data?.copyright ? (
            <p className="mt-6 font-secondary text-xs text-neutral-500">{data.copyright}</p>
          ) : null}
        </div>

        <div className="grid w-full grid-cols-1 gap-8 sm:grid-cols-2 md:w-auto md:grid-cols-3">
          <nav aria-label={copy.navigationLabel}>
            <h2 className="font-primary text-sm font-bold text-primary">{copy.company}</h2>
            <LinkSection links={data?.internal_links} locale={locale} />
          </nav>

          <nav aria-label={copy.legalNavigationLabel}>
            <h2 className="font-primary text-sm font-bold text-primary">{copy.legal}</h2>
            <LinkSection links={ensureLegalLinks(data?.policy_links)} locale={locale} />
          </nav>

          <nav aria-label={copy.socialNavigationLabel}>
            <h2 className="font-primary text-sm font-bold text-primary">{copy.connect}</h2>
            <SocialLinks links={data?.social_media_links} />
          </nav>
        </div>
      </div>
    </footer>
  );
};

const ensureLegalLinks = (links?: { text: string; URL?: string }[]) => {
  const configured = (links ?? []).filter((link) => Boolean(link?.text));
  const labels = new Set(configured.map((link) => link.text.trim().toLowerCase()));
  return [
    ...configured,
    ...(!labels.has("privacy policy") ? [{ text: "Privacy Policy", URL: "/privacy-policy" }] : []),
    ...(!labels.has("terms of service") ? [{ text: "Terms of Service", URL: "/terms-of-service" }] : []),
    ...(!labels.has("medical disclaimer") ? [{ text: "Medical Disclaimer", URL: "/terms-of-service#medical-disclaimer" }] : []),
    ...(!labels.has("patient consent") ? [{ text: "Patient Consent", URL: "/consent" }] : []),
  ];
};

const linkClassName =
  "inline-flex min-h-11 items-center text-sm font-secondary text-neutral-600 transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 rounded";

const LinkSection = ({ links, locale }: { links?: { text: string; URL?: string }[]; locale: string }) => (
  <ul className="mt-4 flex flex-col gap-2">
    {(links ?? []).map((link) => {
      const label = link.text.trim().toLowerCase();
      const legalPath = label === "privacy policy"
        ? `/${locale}/privacy-policy`
        : label === "terms of service"
          ? `/${locale}/terms-of-service`
          : label === "medical disclaimer"
            ? `/${locale}/terms-of-service#medical-disclaimer`
            : label === "cookie policy"
              ? `/${locale}/privacy-policy`
              : label === "patient consent"
                ? `/${locale}/consent`
                : null;
      const rawUrl = link.URL || "/";
      const isExternal = /^https?:\/\//i.test(rawUrl) || rawUrl.startsWith("//");
      const href = legalPath ?? (isExternal ? rawUrl : localizedPath(locale, rawUrl));

      return (
        <li key={`${link.text}-${rawUrl}`}>
          {isExternal ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClassName}
            >
              {link.text}
            </a>
          ) : (
            <Link href={href} className={linkClassName}>
              {link.text}
            </Link>
          )}
        </li>
      );
    })}
  </ul>
);

const SocialLinks = ({ links }: { links?: { text: string; URL?: string }[] }) => {
  const getIcon = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes("twitter") || lower === "x") return <FaXTwitter />;
    if (lower.includes("linkedin")) return <FaLinkedin />;
    if (lower.includes("github")) return <FaGithub />;
    if (lower.includes("instagram")) return <FaInstagram />;
    if (lower.includes("facebook")) return <FaFacebook />;
    return null;
  };

  if (!links?.length) return null;

  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {links.map((link) => {
        const icon = getIcon(link.text);
        return (
          <li key={`${link.text}-${link.URL}`}>
            <a
              href={link.URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-lg text-neutral-600 transition-colors hover:bg-brand-50 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              title={link.text}
              aria-label={link.text}
            >
              {icon ? <span aria-hidden="true">{icon}</span> : <span className="px-2 text-xs">{link.text}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
};
