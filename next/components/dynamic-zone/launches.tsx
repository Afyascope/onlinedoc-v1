import { Container } from "../container";

type LaunchItem = {
  id?: number | string;
  mission_number?: string | number;
  title?: string;
  description?: string;
};

export const Launches = ({
  heading,
  sub_heading,
  launches,
}: {
  heading?: string;
  sub_heading?: string;
  launches?: LaunchItem[] | null;
}) => {
  const items = (Array.isArray(launches) ? launches : []).filter(
    (entry) => typeof entry?.title === "string" && entry.title.trim().length > 0,
  );

  if (!heading && !sub_heading && items.length === 0) return null;

  return (
    <section aria-label={heading || undefined} className="bg-white py-16 md:py-24">
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          {(heading || sub_heading) && (
            <header className="max-w-xl">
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
            <ol className="divide-y divide-border rounded-2xl border border-border bg-surface">
              {items.map((entry, index) => (
                <li key={entry.id ?? entry.title} className="flex gap-5 p-6">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 font-primary text-sm font-semibold text-brand"
                  >
                    {entry.mission_number ?? String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-primary text-lg font-semibold leading-snug text-primary">
                      {entry.title}
                    </h3>
                    {entry.description ? (
                      <p className="mt-2 font-secondary text-base leading-relaxed text-neutral-600">
                        {entry.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </Container>
    </section>
  );
};
