import { Resend, type CreateEmailOptions } from "resend";
import { SITE } from "./site";
import { within } from "./within";

/** Get Listed and Contact form notifications land here (Moe reads this inbox). */
const TO_EMAIL = "info@onepointsolutionsca.com";
const FROM_EMAIL = "WhereToYEG <info@onepointsolutionsca.com>";

let resend: Resend | null = null;
function getClient(): Resend {
  if (!resend) {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("Missing RESEND_API_KEY");
    resend = new Resend(key);
  }
  return resend;
}

/** Resend returns its errors instead of throwing them. Unchecked, a refused email looked like "sent". */
async function send(mail: CreateEmailOptions): Promise<void> {
  const { error } = await within(10_000, "Resend", getClient().emails.send(mail));
  if (error) throw new Error(`Resend refused the email: ${error.name}: ${error.message}`);
}

/** Shown when the email did not go out. */
export const NOT_SENT_MESSAGE = `Sorry, your message was not sent. Please try again in a few minutes, or email us at ${SITE.deliveryEmail}.`;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fieldRow(label: string, value: string): string {
  return `<tr><td style="padding:8px 16px;color:#7a8a95;font-size:13px;text-transform:uppercase;letter-spacing:.06em;font-weight:600;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:8px 16px;color:#0f2733;font-size:15px">${escapeHtml(value).replace(/\n/g, "<br>")}</td></tr>`;
}

function toEmailHtml(title: string, fields: Record<string, string>, footer?: string): string {
  const rows = Object.entries(fields).map(([k, v]) => fieldRow(k, v)).join("");
  return `<!doctype html><html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;background:#f5f7f9;margin:0;padding:24px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(15,39,51,0.06)">
  <tr><td style="background:linear-gradient(135deg,#0f2733,#1a4d5c);padding:20px 24px;color:white">
    <div style="font-size:11px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;opacity:.7">wheretoyeg.ca</div>
    <div style="font-size:22px;font-weight:800;margin-top:4px">${escapeHtml(title)}</div>
  </td></tr>
  <tr><td style="padding:8px 8px 20px 8px"><table cellpadding="0" cellspacing="0" width="100%">${rows}</table></td></tr>
  ${footer ? `<tr><td style="padding:0 24px 20px 24px;color:#7a8a95;font-size:12px">${escapeHtml(footer)}</td></tr>` : ""}
</table></body></html>`;
}

function toEmailText(title: string, fields: Record<string, string>): string {
  return `${title}\n\n${Object.entries(fields).map(([k, v]) => `${k}:\n${v}`).join("\n\n")}`;
}

export type ContactPayload = {
  name: string;
  email: string;
  message: string;
  subject?: string;
};

// Subjects come from form input: keep them on one line and a sane length.
const oneLine = (s: string, max = 200) => s.replace(/[\r\n]+/g, " ").slice(0, max);

export async function sendContactEmail(p: ContactPayload): Promise<void> {
  const fields = {
    "From": `${p.name} <${p.email}>`,
    ...(p.subject ? { "Subject": p.subject } : {}),
    "Message": p.message,
  };
  await send({
    from: FROM_EMAIL,
    to: TO_EMAIL,
    replyTo: p.email,
    subject: oneLine(`[WhereToYEG] Contact, ${p.name}${p.subject ? `, ${p.subject}` : ""}`),
    html: toEmailHtml("New contact form submission", fields),
    text: toEmailText("New contact form submission", fields),
  });
}

export type GetListedPayload = {
  businessName: string;
  contactName: string;
  email: string;
  phone?: string;
  businessPhone?: string;
  website?: string;
  category?: string;
  subcategory?: string;
  tier?: string;
  description?: string;
  hours?: string;
  notes?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  homeBased?: boolean;
};

export async function sendGetListedEmail(p: GetListedPayload): Promise<void> {
  const fields: Record<string, string> = {
    "Business": p.businessName,
    "Contact": `${p.contactName} <${p.email}>`,
    ...(p.phone ? { "Contact phone": p.phone } : {}),
    ...(p.businessPhone ? { "Business phone": p.businessPhone } : {}),
    ...(p.address ? { "Street address": p.address } : {}),
    ...(p.city ? { "City or town": p.city } : {}),
    ...(p.postalCode ? { "Postal code": p.postalCode } : {}),
    "Show street address": p.homeBased ? "No. Works from home, do not show the street address" : "Yes",
    ...(p.website ? { "Website": p.website } : {}),
    ...(p.category ? { "Category": p.category } : {}),
    ...(p.subcategory ? { "Type": p.subcategory } : {}),
    ...(p.description ? { "About the business": p.description } : {}),
    ...(p.hours ? { "Hours": p.hours } : {}),
    ...(p.tier ? { "Plan": p.tier } : {}),
    ...(p.notes ? { "Notes": p.notes } : {}),
  };
  await send({
    from: FROM_EMAIL,
    to: TO_EMAIL,
    replyTo: p.email,
    subject: oneLine(`[WhereToYEG] New listing request, ${p.businessName}${p.tier ? ` (${p.tier})` : ""}`),
    html: toEmailHtml("New Get Listed submission", fields),
    text: toEmailText("New Get Listed submission", fields),
  });
}
