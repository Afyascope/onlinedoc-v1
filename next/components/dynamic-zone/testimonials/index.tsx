import Image from "next/image";
import { Container } from "../../container";
import { strapiImage } from "@/lib/strapi/strapiImage";

type TestimonialUser = {
  firstname?: string;
  lastname?: string;
  job?: string;
  image?: {
    url?: string;
    alternativeText?: string | null;
  } | null;
};

type TestimonialItem = {
  id?: number | string;
  text?: string;
  user?: TestimonialUser | null;
};

function safeImageSrc(url?: string): string | null {
  if (!url) return null;
  try {
    const resolved = strapiImage(url);
    return /^https?:\/\//i.test(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

export const Testimonials = ({
  heading,
  sub_heading,
  testimonials,
}: {
  heading?: string;
  sub_heading?: string;
  testimonials?: TestimonialItem[] | null;
}) => {
  const items = (Array.isArray(testimonials) ? testimonials : [])
    .filter((item) => typeof item?.text === "string" && item.text.trim().length > 0)
    .slice(0, 6);

  if (!heading && !sub_heading && items.length === 0) return null;

  return (
    <section aria-label={heading || undefined} className="bg-neutral-50 py-16 md:py-24">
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
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => {
              const user = item.user;
              const fullName = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim();
              const imageSrc = safeImageSrc(user?.image?.url);
              const initials = [user?.firstname, user?.lastname]
                .filter(Boolean)
                .map((part) => part!.trim().charAt(0).toUpperCase())
                .join("");

              return (
                <figure
                  key={item.id ?? index}
                  className="flex h-full flex-col justify-between rounded-2xl border border-border bg-white p-6 shadow-sm"
                >
                  <blockquote className="font-secondary text-base leading-relaxed text-neutral-700">
                    <p>{item.text}</p>
                  </blockquote>
                  {(fullName || user?.job || imageSrc) && (
                    <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                      {imageSrc ? (
                        <Image
                          src={imageSrc}
                          alt={user?.image?.alternativeText?.trim() || fullName || ""}
                          width={44}
                          height={44}
                          className="h-11 w-11 shrink-0 rounded-full object-cover"
                        />
                      ) : initials ? (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 font-primary text-sm font-semibold text-brand"
                        >
                          {initials}
                        </span>
                      ) : null}
                      <div className="min-w-0">
                        {fullName ? (
                          <p className="truncate font-primary text-sm font-semibold text-primary">{fullName}</p>
                        ) : null}
                        {user?.job ? (
                          <p className="truncate font-secondary text-xs text-neutral-600">{user.job}</p>
                        ) : null}
                      </div>
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        ) : null}
      </Container>
    </section>
  );
};
