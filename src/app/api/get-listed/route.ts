import { NextResponse } from "next/server";
import { clientIp, isRateLimited } from "@/lib/rateLimit";
import { NOT_SENT_MESSAGE, sendGetListedEmail, type GetListedPayload } from "@/lib/email";
import { saveFailedForm } from "@/lib/failedForms";
import { OUTSIDE_AREA_MESSAGE, POSTAL_FORMAT_MESSAGE, checkServiceArea, formatPostal } from "@/lib/serviceArea";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Worst case is 15 s: 10 for the email, 5 to keep a copy.
export const maxDuration = 30;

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

/** The form posts JSON when JavaScript runs, and a normal form post when it doesn't. */
async function readBody(req: Request): Promise<{ data: Record<string, unknown>; isForm: boolean }> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
    const fd = await req.formData().catch(() => null);
    const data: Record<string, unknown> = {};
    fd?.forEach((v, k) => { if (typeof v === "string") data[k] = v; });
    return { data, isForm: true };
  }
  const json = await req.json().catch(() => ({}));
  return { data: json && typeof json === "object" && !Array.isArray(json) ? json : {}, isForm: false };
}

const s = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  const limited = isRateLimited(`get-listed:${clientIp(req)}`);
  let isForm = false;
  // Without JavaScript the browser lands on a plain result page instead of reading JSON.
  const answer = (status: number, body: { ok?: true; error?: string; outsideArea?: true }) => {
    if (!isForm) return NextResponse.json(body, { status });
    const result = body.ok ? "sent" : body.outsideArea ? "outside" : status === 429 ? "busy" : status >= 500 ? "failed" : "error";
    return NextResponse.redirect(new URL(`/get-listed/result?status=${result}`, req.url), 303);
  };
  try {
    const parsed = await readBody(req);
    const data = parsed.data;
    isForm = parsed.isForm;
    if (limited) return answer(429, { error: "Too many messages. Please wait a few minutes and try again." });

    if (typeof data.website_url === "string" && data.website_url.length > 0) {
      return answer(200, { ok: true });
    }

    const businessName = s(data.businessName, 200);
    const contactName = s(data.contactName, 120);
    const email = s(data.email, 254);
    const phone = s(data.phone, 40);
    const businessPhone = s(data.businessPhone, 40);
    const website = s(data.website, 300);
    const category = s(data.category, 120);
    const subcategory = s(data.subcategory, 120);
    const tier = s(data.tier, 60);
    const description = s(data.description, 2000);
    const hours = s(data.hours, 500);
    const notes = String(data.notes ?? "").trim();
    const address = s(data.address, 200);
    const city = s(data.city, 80);
    const postal = s(data.postalCode, 12);
    const homeBased = data.homeBased === true || data.homeBased === "true" || data.homeBased === "on";

    if (!businessName || businessName.length < 2) return answer(400, { error: "Business name is required." });
    if (!contactName || contactName.length < 2) return answer(400, { error: "Contact name is required." });
    if (!validEmail(email)) return answer(400, { error: "Valid email is required." });
    if (notes.length > 5000) return answer(400, { error: "Notes are too long." });
    if (address.length < 4) return answer(400, { error: "Street address is required." });
    if (!city) return answer(400, { error: "City or town is required." });
    if (!postal) return answer(400, { error: "Postal code is required." });

    // Needed to make a listing without asking again (Moe 2026-12-24). Same limits as GetListedForm.
    if (!category) return answer(400, { error: "Please pick a category, or Not sure." });
    if (businessPhone.replace(/\D/g, "").length < 10) return answer(400, { error: "Business phone with the area code is required." });
    if (description.length < 20) return answer(400, { error: "Please tell us what the business does, in a sentence or two." });
    if (!hours) return answer(400, { error: "Business hours are required. You can write By appointment." });

    // Edmonton and surrounding area only (Moe 2026-12-21). Outside requests get a message and no email.
    const area = checkServiceArea(city, postal);
    if (!area.ok) {
      return area.reason === "postal_format"
        ? answer(400, { error: POSTAL_FORMAT_MESSAGE })
        : answer(422, { error: OUTSIDE_AREA_MESSAGE, outsideArea: true });
    }

    if (isBlocked(businessName, email, website)) return answer(200, { ok: true });

    const mail: GetListedPayload = {
      businessName, contactName, email, phone, businessPhone, website, category, subcategory, tier,
      description, hours, notes, address, city, postalCode: formatPostal(postal), homeBased,
    };
    try {
      await sendGetListedEmail(mail);
    } catch (err) {
      console.error("get-listed email failed", err);
      await saveFailedForm("get-listed", mail);
      return answer(502, { error: NOT_SENT_MESSAGE });
    }
    return answer(200, { ok: true });
  } catch (err) {
    console.error("get-listed POST failed", err);
    return answer(500, { error: "Something went wrong. Please try again." });
  }
}
