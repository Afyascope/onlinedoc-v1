import { Container } from "../../container";
import {
  IconChartHistogram,
  IconHeartRateMonitor,
  IconMessages,
  IconShieldCheck,
} from "@tabler/icons-react";

type FeatureStat = {
  number?: string;
  text?: string;
};

type FeatureCardData = {
  title?: string;
  Title?: string;
  description?: string;
  top_items?: FeatureStat[];
  before_ray_items?: Record<string, string>;
  after_ray_items?: Record<string, string>;
};

type FeatureCard = {
  key: string;
  icon: typeof IconHeartRateMonitor;
  title?: string;
  description?: string;
  stats?: FeatureStat[];
  tags?: string[];
};

function rayTags(card?: FeatureCardData | null): string[] {
  return [card?.before_ray_items, card?.after_ray_items].flatMap((group) =>
    group && typeof group === "object"
      ? Object.values(group).filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      : [],
  );
}

export const Features = ({
  heading,
  sub_heading,
  globe_card,
  ray_card,
  graph_card,
  social_media_card,
}: {
  heading?: string;
  sub_heading?: string;
  globe_card?: FeatureCardData | null;
  ray_card?: FeatureCardData | null;
  graph_card?: FeatureCardData | null;
  social_media_card?: FeatureCardData | null;
}) => {
  const cards: FeatureCard[] = [
    {
      key: "globe",
      icon: IconHeartRateMonitor,
      title: globe_card?.title,
      description: globe_card?.description,
    },
    {
      key: "ray",
      icon: IconShieldCheck,
      title: ray_card?.title,
      description: ray_card?.description,
      tags: rayTags(ray_card),
    },
    {
      key: "graph",
      icon: IconChartHistogram,
      title: graph_card?.title,
      description: graph_card?.description,
      stats: Array.isArray(graph_card?.top_items)
        ? graph_card.top_items.filter((item) => item?.number || item?.text)
        : [],
    },
    {
      key: "social",
      icon: IconMessages,
      title: social_media_card?.title || social_media_card?.Title,
      description: social_media_card?.description,
    },
  ].filter((card) => Boolean(card.title || card.description));

  if (!heading && !sub_heading && cards.length === 0) return null;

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

        {cards.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.key}
                  className="flex h-full flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm md:p-7"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand"
                  >
                    <Icon className="h-6 w-6" stroke={1.8} />
                  </span>
                  {card.title ? (
                    <h3 className="mt-5 font-primary text-xl font-semibold leading-snug text-primary">
                      {card.title}
                    </h3>
                  ) : null}
                  {card.description ? (
                    <p className="mt-2 font-secondary text-base leading-relaxed text-neutral-600">
                      {card.description}
                    </p>
                  ) : null}

                  {card.stats && card.stats.length > 0 ? (
                    <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-5">
                      {card.stats.map((stat, index) => (
                        <div key={`${stat.text ?? stat.number}-${index}`}>
                          <dt className="font-primary text-2xl font-bold text-primary">{stat.number || stat.text}</dt>
                          {stat.number && stat.text ? (
                            <dd className="mt-1 font-secondary text-sm leading-snug text-neutral-600">
                              {stat.text}
                            </dd>
                          ) : null}
                        </div>
                      ))}
                    </dl>
                  ) : null}

                  {card.tags && card.tags.length > 0 ? (
                    <ul className="mt-6 flex flex-wrap gap-2 border-t border-border pt-5">
                      {card.tags.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full bg-brand-50 px-3 py-1 font-secondary text-xs font-medium text-brand"
                        >
                          {tag}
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
