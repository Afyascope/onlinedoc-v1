export type ProductOffer = {
  "@type": "Offer";
  url: string;
  price: string;
  priceCurrency: string;
  seller: { "@id": string };
};

export function buildProductOffer(
  url: string,
  price: unknown,
  priceCurrency: string,
  sellerId: string,
): ProductOffer | undefined {
  const amount =
    typeof price === "number"
      ? price
      : typeof price === "string" && price.trim()
        ? Number(price)
        : Number.NaN;

  if (!Number.isFinite(amount) || amount < 0 || priceCurrency !== "KES") {
    return undefined;
  }

  return {
    "@type": "Offer",
    url,
    price: String(amount),
    priceCurrency,
    seller: { "@id": sellerId },
  };
}
