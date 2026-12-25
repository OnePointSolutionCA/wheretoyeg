import { NextResponse } from "next/server";
import { clientIp, isRateLimited } from "@/lib/rateLimit";
import { NOT_SENT_MESSAGE, sendContactEmail, type ContactPayload } from "@/lib/email";
import { saveFailedForm } from "@/lib/failedForms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Worst case is 15 s: 10 for the email, 5 to keep a copy.
export const maxDuration = 30;

function validEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export async function POST(req: Request) {
  if (isRateLimited(`contact:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Too many messages. Please wait a few minutes and try again." }, { status: 429 });
  }
  try {
    const data = await req.json().catch(() => ({}));

    // Honeypot, if a bot filled it, silently 200
    if (typeof data.website_url === "string" && data.website_url.length > 0) {
      return NextResponse.json({ ok: true });
    }

    const name = String(data.name ?? "").trim().slice(0, 120);
    const email = String(data.email ?? "").trim().slice(0, 254);
    const message = String(data.message ?? "").trim();
    const subject = String(data.subject ?? "").trim().slice(0, 200);

    if (!name || name.length < 2) return NextResponse.json({ error: "Name is required." }, { status: 400 });
    if (!validEmail(email)) return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    if (!message || message.length < 5) return NextResponse.json({ error: "Message is too short." }, { status: 400 });
    if (message.length > 5000) return NextResponse.json({ error: "Message is too long." }, { status: 400 });

    const mail: ContactPayload = { name, email, message, subject: subject || undefined };
    try {
      await sendContactEmail(mail);
    } catch (err) {
      console.error("contact email failed", err);
      await saveFailedForm("contact", mail);
      return NextResponse.json({ error: NOT_SENT_MESSAGE }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("contact POST failed", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
