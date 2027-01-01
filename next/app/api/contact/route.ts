import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/send";
import { emailRateLimit } from "@/lib/email/rate-limit";
import { validateContactInput } from "@/lib/contact/validation";
import { getContactRecipient } from "@/lib/contact/recipient.mjs";

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (body && typeof body === "object" && !Array.isArray(body)) {
    const honeypot = (body as Record<string, unknown>).website;
    if (typeof honeypot === "string" && honeypot.trim().length > 0) {
      return NextResponse.json({ success: true });
    }
  }

  const validation = validateContactInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: "Please correct the highlighted fields.", errors: validation.errors },
      { status: 400 },
    );
  }

  if (!emailRateLimit(`contact:${clientKey(request)}`)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 },
    );
  }

  const result = await sendEmail({
    to: getContactRecipient(),
    replyTo: validation.value.email,
    subject: `New inquiry from ${validation.value.name}`,
    template: "contact-message",
    props: validation.value,
  });

  if (!result.success) {
    return NextResponse.json(
      { error: "Unable to send your message. Please try again later." },
      { status: 502 },
    );
  }

  return NextResponse.json({ success: true });
}
