import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { OrganizationSchema, WebSiteSchema } from "@/components/seo/json-ld";
import { fetchCached } from "@/lib/strapi/fetchCached";
import { isValidLocale } from "@/lib/i18n/locale";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

export default async function MarketingLayout({
  children,
  params: { locale }
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  const validLocale = isValidLocale(locale);
  const pageData = validLocale ? await fetchCached("global", { filters: { locale } }, true) : null;
  const copy = getPublicUiCopy(validLocale ? locale : "en");

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        {copy.common.skipToContent}
      </a>
      <OrganizationSchema />
      <WebSiteSchema />
      <Navbar data={pageData?.navbar} locale={locale} />
      <div id="main-content" tabIndex={-1} className="outline-none">
        {children}
      </div>
      <Footer data={pageData?.footer} locale={locale} />
    </>
  );
}
