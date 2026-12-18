import { IconBooks } from "@tabler/icons-react";
import { getLocaleFromPathname, localizedPath } from "@/lib/locale-path.mjs";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

export function EmptyLibrary({ locale, pathname }: { locale?: string; pathname?: string }) {
  const activeLocale = locale || getLocaleFromPathname(pathname) || "en";
  const copy = getPublicUiCopy(activeLocale).marketing;
  return (
    <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
      <IconBooks size={48} stroke={1.5} aria-hidden="true" />
      <p className="mt-4 text-sm font-medium text-neutral-500">{copy.libraryEmpty}</p>
      <p className="mt-1 text-xs text-neutral-400">{copy.libraryEmptyBody}</p>
      <a
        href={localizedPath(activeLocale, "/products")}
        className="mt-4 inline-flex items-center px-4 py-2 rounded-xl bg-brand text-white text-sm font-medium hover:bg-brand-hover transition-colors"
      >
        {copy.browseProducts}
      </a>
    </div>
  );
}
