import { BlocksRenderer } from "@strapi/blocks-react-renderer";
import type { ConsentDocument } from "@/lib/consent/types";

export function consentSectionAnchor(heading: string, index: number) {
  const slug = heading
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `consent-section-${index + 1}${slug ? `-${slug}` : ""}`;
}

export function ConsentSections({
  document,
  compact = false,
}: {
  document: ConsentDocument;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "space-y-6" : "space-y-9"}>
      <p className="font-secondary text-base leading-7 text-neutral-700 sm:text-lg sm:leading-8">
        {document.introduction}
      </p>

      {document.sections.map((section, index) => {
        const anchor = consentSectionAnchor(section.heading, index);
        const headingId = `${anchor}-heading`;

        return (
          <section key={section.id} id={anchor} aria-labelledby={headingId} className="scroll-mt-24">
            <div className="mb-3 flex items-baseline gap-3">
              <span
                aria-hidden="true"
                className="font-primary text-xs font-bold tabular-nums text-brand"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2
                id={headingId}
                className={`${
                  compact ? "text-lg sm:text-xl" : "text-xl sm:text-2xl"
                } font-primary font-semibold leading-snug tracking-tight text-primary`}
              >
                {section.heading}
              </h2>
            </div>
            <div className="prose prose-slate max-w-none break-words font-secondary prose-headings:font-primary prose-headings:text-primary prose-p:text-neutral-700 prose-p:leading-7 prose-li:text-neutral-700 prose-strong:text-primary prose-a:text-brand prose-a:underline-offset-4">
              <BlocksRenderer content={section.content as any} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
