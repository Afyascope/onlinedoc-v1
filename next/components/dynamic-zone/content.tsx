import { BlocksRenderer } from "@strapi/blocks-react-renderer";
import { Container } from "../container";

export function Content({ content }: { content?: any[] }) {
  if (!content?.length) return null;

  return (
    <section className="py-12 md:py-16">
      <Container>
        <div className="prose prose-lg mx-auto max-w-3xl font-secondary prose-headings:font-primary prose-headings:text-primary prose-p:text-neutral-700 prose-a:text-brand prose-a:underline-offset-4 prose-strong:text-primary prose-li:text-neutral-700">
          <BlocksRenderer content={content} />
        </div>
      </Container>
    </section>
  );
}
