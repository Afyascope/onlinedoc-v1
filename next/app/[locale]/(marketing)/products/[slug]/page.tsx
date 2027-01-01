import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import { SingleProduct } from "@/components/products/single-product";
import DynamicZoneManager from '@/components/dynamic-zone/manager'
import { absoluteUrl } from "@/lib/seo/alternates";
import { generateMetadataObject } from "@/lib/shared/metadata";
import { isMeaningfulMetadataDescription } from "@/lib/seo/metadata-quality";
import { absoluteMediaUrl } from "@/lib/media/absolute-media-url";
import { ProductSchema, BreadcrumbSchema } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";


import fetchContentType from "@/lib/strapi/fetchContentType";
import { fetchCached } from "@/lib/strapi/fetchCached";
import { toClientProduct, sanitizeProductDynamicZone } from "@/lib/strapi/sanitizeProduct";

export async function generateMetadata({
  params,
}: {
  params: { locale: string, slug: string };
}): Promise<Metadata> {
  const pageData = await fetchContentType("products", {
    filters: { slug: params.slug },
    populate: {
      images: { fields: ["url", "alternativeText", "width", "height"] },
    },
  }, true, undefined, { throwOnError: true })

  if (!pageData) {
    notFound();
  }

  // Products are not localized: the same entry is served under every locale
  // prefix, so it is canonicalized to the default-locale URL with no hreflang.
  const canonical = absoluteUrl(`/en/products/${params.slug}`);
  return generateMetadataObject(undefined, {
    locale: "en",
    canonical,
    fallbackTitle: pageData?.name,
    fallbackDescription: isMeaningfulMetadataDescription(pageData?.description)
      ? pageData.description
      : pageData?.name
        ? `Explore ${pageData.name}, a digital health resource from OnlineDoc Healthcare.`
        : undefined,
    fallbackImage: pageData?.images?.[0]?.url,
    fallbackImageAlt: pageData?.images?.[0]?.alternativeText,
  });
}

export default async function SingleProductPage({
  params,
}: {
  params: { slug: string, locale: string };
}) {
  const product = await fetchCached("products", {
    filters: { slug: params.slug },
    populate: {
      images: { fields: ["url", "alternativeText", "width", "height", "mime", "ext"] },
      file: { fields: ["url", "mime", "ext"] },
      perks: { fields: ["text"] },
      categories: { fields: ["name"] },
      dynamic_zone: {
        on: {
          "dynamic-zone.related-products": {
            fields: ["heading", "sub_heading"],
            populate: {
              products: {
                fields: ["name", "slug", "description", "price", "featured"],
                populate: {
                  images: { fields: ["url", "alternativeText", "mime", "ext"] },
                  file: { fields: ["url", "mime", "ext"] },
                  categories: { fields: ["name"] },
                },
              },
              CTA: true,
            },
          },
          "dynamic-zone.cta": {
            fields: ["heading", "sub_heading"],
            populate: { CTAs: true },
          },
        },
      },
    },
  }, true, undefined, { throwOnError: true })

  if (!product) {
    notFound();
  }

  // Strip the server-only downloadable file URL before serializing product
  // data to the client (both the main product and its related products).
  const clientProduct = toClientProduct(product);
  const clientDynamicZone = sanitizeProductDynamicZone(product.dynamic_zone);

  const productImage = product.images?.[0]?.url;
  const canonicalProductUrl = absoluteUrl(`/en/products/${params.slug}`);
  const breadcrumbs = [
    {
      name: params.locale === "sw" ? "Nyumbani" : "Home",
      href: absoluteUrl(`/${params.locale}`),
    },
    {
      name: params.locale === "sw" ? "Bidhaa" : "Products",
      href: absoluteUrl(`/${params.locale}/products`),
    },
    { name: product.name, href: canonicalProductUrl },
  ];

  return (
    <main className="relative overflow-hidden w-full">
      <BreadcrumbSchema items={breadcrumbs} />
      <ProductSchema
        name={product.name}
        description={product.description || undefined}
        url={canonicalProductUrl}
        imageUrl={absoluteMediaUrl(productImage)}
        price={product.price}
        priceCurrency="KES"
      />
      <Container className="pt-24 pb-16 md:pt-28 md:pb-20">
        <Breadcrumbs items={breadcrumbs} />
        <SingleProduct product={clientProduct} locale={params.locale} />
      </Container>

      {product?.dynamic_zone && (<DynamicZoneManager dynamicZone={clientDynamicZone} locale={params.locale} />)}
    </main>
  );
}
