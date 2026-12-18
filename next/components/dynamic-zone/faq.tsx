import { Container } from "@/components/container";
import { IconPlus } from "@tabler/icons-react";

type FaqItem = {
  id?: number | string;
  question?: string;
  answer?: string;
};

export const FAQ = ({
  heading,
  sub_heading,
  faqs,
}: {
  heading?: string;
  sub_heading?: string;
  faqs?: FaqItem[] | null;
}) => {
  const items = (Array.isArray(faqs) ? faqs : []).filter(
    (faq) => typeof faq?.question === "string" && faq.question.trim() && typeof faq.answer === "string" && faq.answer.trim(),
  );

  if (!heading && !sub_heading && items.length === 0) return null;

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

        {items.length > 0 ? (
          <div className="mt-10 max-w-3xl divide-y divide-border rounded-2xl border border-border bg-surface px-5 sm:px-6">
            {items.map((faq, index) => (
              <details key={faq.id ?? faq.question ?? index} className="group py-1">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-primary text-base font-semibold leading-snug text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 rounded-lg sm:text-lg [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <IconPlus
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 text-brand transition-transform duration-200 group-open:rotate-45"
                  />
                </summary>
                <div className="pb-4 pr-8 font-secondary text-sm leading-relaxed text-neutral-600 sm:text-base">
                  <p>{faq.answer}</p>
                </div>
              </details>
            ))}
          </div>
        ) : null}
      </Container>
    </section>
  );
};
