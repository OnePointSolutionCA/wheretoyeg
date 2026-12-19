import { NextResponse } from "next/server";
import { clientIp, isRateLimited } from "@/lib/rateLimit";
import { sendGetListedEmail } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Senders Moe asked to block (2026-12-01): Coast2Coast First Aid/CPR keeps
// resubmitting. Their requests get a normal "ok" but no email is sent.
// 2026-12-18: thereisnomoat.fyi sent 20 bulk citation submissions in one
// afternoon (none in Edmonton), each from a made-up mailbox on that domain.
const BLOCKED_EMAIL_PARTS = ["globalcitationshub.com", "c2cfirstaid", "@thereisnomoat.fyi", ".thereisnomoat.fyi"];

function isBlocked(businessName: string, email: string, website: string): boolean {
  const e = email.toLowerCase();
  if (BLOCKED_EMAIL_PARTS.some((p) => e.includes(p))) return true;
  const squash = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  return [squash(businessName), squash(website), squash(e)].some(
    (v) =>
      v.includes("c2cfirstaid") ||
      ((v.includes("coast2coast") || v.includes("coasttocoast")) && (v.includes("firstaid") || v.includes("cpr")))
  );
}

function validEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export async function POST(req: Request) {
  if (isRateLimited(`get-listed:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Too many messages. Please wait a few minutes and try again." }, { status: 429 });
  }
  try {
    const data = await req.json().catch(() => ({}));

    if (typeof data.website_url === "string" && data.website_url.length > 0) {
      return NextResponse.json({ ok: true });
    }

    const businessName = String(data.businessName ?? "").trim().slice(0, 200);
    const contactName = String(data.contactName ?? "").trim().slice(0, 120);
    const email = String(data.email ?? "").trim().slice(0, 254);
    const phone = String(data.phone ?? "").trim().slice(0, 40);
    const website = String(data.website ?? "").trim().slice(0, 300);
    const category = String(data.category ?? "").trim().slice(0, 120);
    const tier = String(data.tier ?? "").trim().slice(0, 60);
    const notes = String(data.notes ?? "").trim();

    if (!businessName || businessName.length < 2) return NextResponse.json({ error: "Business name is required." }, { status: 400 });
    if (!contactName || contactName.length < 2) return NextResponse.json({ error: "Contact name is required." }, { status: 400 });
    if (!validEmail(email)) return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    if (notes.length > 5000) return NextResponse.json({ error: "Notes are too long." }, { status: 400 });

    if (isBlocked(businessName, email, website)) return NextResponse.json({ ok: true });

    await sendGetListedEmail({ businessName, contactName, email, phone, website, category, tier, notes });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("get-listed POST failed", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
