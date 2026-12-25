import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import {
  isSeoRevalidationContentType,
  seoRevalidationPaths,
  seoRevalidationTag,
  type SeoRevalidationDocument,
} from "@/lib/seo/revalidation";

type RevalidationPayload = {
  uid: string;
  documents: SeoRevalidationDocument[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.REVALIDATE_SECRET;
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!expected || !match) return false;

  const suppliedBytes = Buffer.from(match[1]);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length
    && timingSafeEqual(suppliedBytes, expectedBytes);
}

function isPayload(value: unknown): value is RevalidationPayload {
  if (!isRecord(value)
    || typeof value.uid !== "string"
    || !isSeoRevalidationContentType(value.uid)
    || !Array.isArray(value.documents)
    || value.documents.length > 100) {
    return false;
  }

  return value.documents.every(isRecord);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ message: "Invalid token" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }

  if (!isPayload(body)) {
    return NextResponse.json({ message: "Invalid revalidation payload" }, { status: 400 });
  }

  const documents = body.documents.map(document => ({
    locale: document.locale,
    slug: document.slug,
  }));
  const tag = seoRevalidationTag(body.uid);
  const paths = seoRevalidationPaths(body.uid, documents);

  try {
    if (tag) revalidateTag(tag);
    revalidatePath("/", "layout");
    revalidatePath("/sitemap.xml");
    for (const path of paths) revalidatePath(path);
  } catch (error) {
    console.error("SEO cache revalidation failed:", error);
    return NextResponse.json({ message: "Cache revalidation failed" }, { status: 500 });
  }

  return NextResponse.json({ revalidated: true, paths: ["/sitemap.xml", ...paths] });
}
