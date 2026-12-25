import Link from "@/components/Link";
import type { Metadata } from "next";
import { OUTSIDE_AREA_MESSAGE } from "@/lib/serviceArea";
import { SITE } from "@/lib/site";

// Only reached when the Get Listed form is sent without JavaScript. Never indexed.
export const metadata: Metadata = {
  title: { absolute: "Get Listed | WhereToYEG" },
  robots: { index: false, follow: true },
};

const COPY: Record<string, { title: string; body: string }> = {
  sent: {
    title: "Thanks, your request is in.",
    body: "We check every request by hand. If your business fits WhereToYEG, we'll email you to confirm a few details before your free listing goes live.",
  },
  outside: { title: "Sorry, we can't list this business.", body: OUTSIDE_AREA_MESSAGE },
  failed: { title: "Something went wrong.", body: `Your request was not sent. Please go back and try again in a few minutes, or email us at ${SITE.deliveryEmail}.` },
  busy: { title: "Too many requests.", body: "Please wait a few minutes and try again." },
  error: {
    title: "Something was missing.",
    body: "Please go back and check the address, the postal code, the category, the business name and phone, what you do, your hours, your name and your email.",
  },
};

export default function GetListedResult({ searchParams }: { searchParams: { status?: string } }) {
  const status = searchParams.status ?? "error";
  const copy = Object.prototype.hasOwnProperty.call(COPY, status) ? COPY[status] : COPY.error;
  return (
    <section className="container-page py-20">
      <div className="mx-auto max-w-xl rounded-3xl border border-line bg-white p-8 text-center shadow-card sm:p-12">
        <h1 className="font-display text-3xl font-extrabold text-teal">{copy.title}</h1>
        <p className="mt-4 text-teal-500">{copy.body}</p>
        <div className="mt-8">
          {status === "sent" ? (
            <Link href="/" className="btn-primary">Back to WhereToYEG</Link>
          ) : (
            <Link href="/get-listed#apply" className="btn-primary">Back to the form</Link>
          )}
        </div>
      </div>
    </section>
  );
}
