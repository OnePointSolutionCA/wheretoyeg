"use client";

import { useEffect, useRef, useState } from "react";
import {
  OTHER_AREA, OUTSIDE_AREA_MESSAGE, SERVICE_AREA_CITIES, checkServiceArea, isPostalFormat,
} from "@/lib/serviceArea";

/**
 * Get Listed form, one question per screen (Moe 2026-12-21: "like the onepoint form style with
 * categories ... make it professional"). Layout and feel follow onepointsolution.ca/contact,
 * colours and fonts are WhereToYEG's. Without JavaScript every step shows at once and the form
 * posts normally to /api/get-listed, which answers with /get-listed/result.
 */

export type FormCategory = { name: string; subs: string[] };

// All listings are free for now (Moe 2026-11-22). Paid plans are not offered.
const TIER = "Free listing";
const NOT_SURE = "Not sure";

type StepKey = "where" | "category" | "type" | "business" | "you";

const STEP_TITLES: Record<StepKey, string> = {
  where: "Where is your business?",
  category: "What kind of business is it?",
  type: "Which of these fits best?",
  business: "Tell us about your business.",
  you: "Who should we reply to?",
};

const REQUIRED_MESSAGES: Record<string, string> = {
  address: "Please enter the street address.",
  city: "Please pick your city or town.",
  postalCode: "Please enter your postal code.",
  subcategory: "Pick the closest one, or Not sure.",
  businessName: "Please enter the business name.",
  businessPhone: "Please enter the phone number customers should call.",
  description: "Please tell us what you do, in a sentence or two.",
  hours: "Please enter your hours, or write By appointment.",
  contactName: "Please enter your name.",
  email: "Please enter an email we can reply to.",
};

// More answers are required since 2026-12-24 (Moe), so a listing can be made without asking again.
// The same limits are checked in /api/get-listed.
const PHONE_DIGITS = 10;
const DESCRIPTION_MIN = 20;

const field =
  "w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-teal focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20 aria-[invalid=true]:border-coral";
const label = "mb-1 block text-xs font-bold uppercase tracking-wider text-teal-500";
const optional = "font-normal normal-case text-teal-300";
const chip =
  "relative flex min-h-[44px] min-w-0 cursor-pointer items-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold leading-snug text-teal break-words transition-colors hover:border-coral sm:px-4 sm:text-[15px] has-[:checked]:border-coral has-[:checked]:bg-coral/10 has-[:checked]:shadow-[inset_0_0_0_1px_#F1664C] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-coral/40";

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return <p id={`${id}-err`} role="alert" className="mt-1 text-sm font-semibold text-coral-600">{msg}</p>;
}

export function GetListedForm({ categories }: { categories: FormCategory[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<Partial<Record<StepKey, HTMLFieldSetElement | null>>>({});
  const pointerPick = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState<StepKey>("where");
  const currentRef = useRef<StepKey>("where");
  currentRef.current = current;
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [category, setCategory] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [serverError, setServerError] = useState("");

  useEffect(() => setReady(true), []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const subs = categories.find((c) => c.name === category)?.subs ?? [];
  // The type step counts until a category without types (or Not sure) is picked, so the total rarely jumps.
  const steps: StepKey[] = ["where", "category", ...(category === "" || subs.length ? (["type"] as StepKey[]) : []), "business", "you"];
  const index = Math.max(0, steps.indexOf(current));
  const isLast = index === steps.length - 1;

  // Edmonton and surrounding area only (Moe 2026-12-21). Shown as soon as we can tell.
  const pc = postalCode.trim().replace(/[\s-]/g, "");
  const outside =
    city === OTHER_AREA ||
    /^\d{5}(\d{4})?$/.test(pc) ||
    (city !== "" && isPostalFormat(postalCode) && !checkServiceArea(city, postalCode).ok);

  function go(key: StepKey) {
    setCurrent(key);
    setServerError("");
    requestAnimationFrame(() => {
      const card = cardRef.current;
      if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start", behavior: "smooth" });
      const st = stepRefs.current[key];
      const target = key === "where" || key === "business" || key === "you"
        ? st?.querySelector<HTMLElement>("input, select, textarea")
        : st?.querySelector<HTMLElement>("legend");
      target?.focus({ preventScroll: true });
    });
  }

  /** Checks the fields of one step and shows a message next to each problem. */
  function validate(key: StepKey): boolean {
    const st = stepRefs.current[key];
    if (!st) return true;
    const next: Record<string, string> = {};
    st.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea").forEach((el) => {
      if (!el.name || el.validity.valid) return;
      if (el.validity.valueMissing) next[el.name] = REQUIRED_MESSAGES[el.name] ?? "Please fill this in.";
      else if (el.name === "email") next[el.name] = "Please check the email address.";
      else next[el.name] = "Please check this answer.";
    });
    if (key === "where" && !next.postalCode && postalCode && !outside && !isPostalFormat(postalCode)) {
      next.postalCode = "Please enter a full postal code, like T5J 0N3.";
    }
    if (key === "business") {
      const value = (name: string) => (st.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)?.value ?? "").trim();
      const phone = value("businessPhone");
      if (!phone) next.businessPhone = REQUIRED_MESSAGES.businessPhone;
      else if (phone.replace(/\D/g, "").length < PHONE_DIGITS) next.businessPhone = "Please enter the full number with the area code.";
      const about = value("description");
      if (!about) next.description = REQUIRED_MESSAGES.description;
      else if (about.length < DESCRIPTION_MIN) next.description = "Please add a little more, a sentence or two is enough.";
      if (!value("hours")) next.hours = REQUIRED_MESSAGES.hours;
    }
    if (key === "category" && !category) next.category = "Pick the closest one, or Not sure.";
    setErrors((prev) => {
      const kept = { ...prev };
      st.querySelectorAll<HTMLElement>("[name]").forEach((el) => delete kept[(el as HTMLInputElement).name]);
      delete kept.category;
      return { ...kept, ...next };
    });
    // First problem in page order, not in the order it was found.
    [...st.querySelectorAll<HTMLInputElement>("[name]")].find((el) => next[el.name])?.focus();
    return Object.keys(next).length === 0 && !(key === "where" && outside);
  }

  /** Typing in a field takes its error message away. */
  function clearError(e: React.FormEvent<HTMLFormElement>) {
    const name = (e.target as HTMLInputElement).name;
    if (name && errors[name]) setErrors((p) => ({ ...p, [name]: "" }));
  }

  function nextStep() {
    if (!validate(current)) return;
    if (!isLast) go(steps[index + 1]);
  }

  /** A tap on a choice moves on, like the OnePoint form. Keyboard arrows only select. */
  function picked(key: StepKey) {
    if (Date.now() - pointerPick.current > 800) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (currentRef.current === key) nextAfter(key);
    }, 280);
  }

  // Reads the latest category from the form, since state may not have settled when the timer fires.
  function nextAfter(key: StepKey) {
    const form = formRef.current;
    const cat = (form?.querySelector<HTMLInputElement>('input[name="category"]:checked')?.value) ?? "";
    const hasSubs = (categories.find((c) => c.name === cat)?.subs.length ?? 0) > 0;
    if (key === "category") go(hasSubs ? "type" : "business");
    else if (key === "type") go("business");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    if (!ready) return; // no JavaScript: the browser posts the form itself
    e.preventDefault();
    if (!isLast) { nextStep(); return; } // Enter in a field means Next
    if (!validate(current)) return;
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {};
    fd.forEach((v, k) => { if (typeof v === "string") body[k] = v; });
    body.homeBased = fd.get("homeBased") === "on";
    setState("sending");
    setServerError("");
    try {
      const res = await fetch("/api/get-listed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to submit.");
      setState("sent");
      requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Failed to submit.");
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div ref={cardRef} className="scroll-mt-28 text-center" role="status">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-coral/10 text-coral">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-teal">Thanks, your request is in.</h3>
        <p className="mx-auto mt-2 max-w-md text-teal-500">Here is what happens next:</p>
        <ol className="mx-auto mt-4 max-w-md space-y-2 text-left text-teal-500">
          <li className="flex gap-3"><span className="font-bold text-coral">1</span><span>We check every request by hand, to make sure the business is in the Edmonton area and fits the site.</span></li>
          <li className="flex gap-3"><span className="font-bold text-coral">2</span><span>We email you to confirm a few details.</span></li>
          <li className="flex gap-3"><span className="font-bold text-coral">3</span><span>Your free listing goes live on WhereToYEG.</span></li>
        </ol>
      </div>
    );
  }

  const hidden = (key: StepKey) => ready && current !== key;
  const err = (name: string) => (errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${name}-err` } : {});
  const legendCls = "mb-4 font-display text-xl font-bold text-teal outline-none sm:text-2xl";

  return (
    <div ref={cardRef} className="scroll-mt-28">
      <form data-clarity-mask="true" ref={formRef} onSubmit={submit} action="/api/get-listed" method="post" noValidate={ready} className="space-y-6"
        onInput={clearError} onChange={clearError}
        onKeyDown={(e) => {
          // Enter in a field means Next (the steps have no submit button until the last one).
          const t = e.target as HTMLElement;
          if (ready && e.key === "Enter" && !isLast && t.tagName === "INPUT" && (t as HTMLInputElement).type !== "radio" && (t as HTMLInputElement).type !== "checkbox") {
            e.preventDefault();
            nextStep();
          }
        }}>
        <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
          <label>Website (leave blank)<input name="website_url" tabIndex={-1} autoComplete="off" /></label>
        </div>
        <input type="hidden" name="tier" value={TIER} />

        {ready && (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-teal-500">
              <span aria-live="polite">Step {index + 1} of {steps.length}</span>
              <span className="text-teal-300">Free listing</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-mist" aria-hidden="true">
              <div className="h-full rounded-full bg-coral transition-[width] duration-300" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
            </div>
          </div>
        )}

        {/* 1. Where */}
        <fieldset ref={(el) => { stepRefs.current.where = el; }} hidden={hidden("where")} className="space-y-4">
          <legend tabIndex={-1} className={legendCls}>{STEP_TITLES.where}</legend>
          <p className="-mt-2 text-sm text-teal-500">We only list businesses located in Edmonton and the surrounding area.</p>
          <label className="block">
            <span className={label}>Street address</span>
            <input name="address" required minLength={4} autoComplete="street-address" className={field} placeholder="10123 99 Street NW" {...err("address")} />
            <FieldError id="address" msg={errors.address} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={label}>City or town</span>
              <select name="city" required value={city} onChange={(e) => setCity(e.target.value)} className={field} {...err("city")}>
                <option value="">Pick your city or town</option>
                {SERVICE_AREA_CITIES.map((c) => (<option key={c} value={c}>{c}</option>))}
                <option value={OTHER_AREA}>{OTHER_AREA}</option>
              </select>
              <FieldError id="city" msg={errors.city} />
            </label>
            <label className="block">
              <span className={label}>Postal code</span>
              <input name="postalCode" required autoComplete="postal-code" maxLength={10} value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)} className={`${field} uppercase`} placeholder="T5J 0N3" {...err("postalCode")} />
              <FieldError id="postalCode" msg={errors.postalCode} />
            </label>
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-[15px] text-teal-500">
            <input type="checkbox" name="homeBased" className="mt-1 h-5 w-5 shrink-0 accent-coral" />
            <span>I work from home, do not show my street address. <span className="text-teal-300">The address still needs to be in the Edmonton area.</span></span>
          </label>
          {outside && (
            <div role="alert" className="rounded-xl border border-coral bg-coral/5 px-4 py-3 text-sm text-coral">
              {OUTSIDE_AREA_MESSAGE}
            </div>
          )}
        </fieldset>

        {/* 2. Category */}
        <fieldset ref={(el) => { stepRefs.current.category = el; }} hidden={hidden("category")}
          onPointerDown={() => { pointerPick.current = Date.now(); }}>
          <legend tabIndex={-1} className={legendCls}>{STEP_TITLES.category}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[...categories.map((c) => c.name), NOT_SURE].map((name) => (
              <label key={name} className={chip}>
                <input type="radio" name="category" value={name} required className="sr-only"
                  onChange={() => { setCategory(name); setErrors((p) => ({ ...p, category: "", subcategory: "" })); picked("category"); }} />
                <span>{name}</span>
              </label>
            ))}
          </div>
          <FieldError id="category" msg={errors.category} />
        </fieldset>

        {/* 3. Type (subcategory). Without JavaScript it is a plain text box. */}
        {!ready ? (
          <fieldset className="space-y-2">
            <legend className={legendCls}>What type of business? <span className={optional}>(optional)</span></legend>
            <input name="subcategory" className={field} placeholder="For example: Shawarma, Dentists, Fades" />
          </fieldset>
        ) : subs.length > 0 ? (
          <fieldset ref={(el) => { stepRefs.current.type = el; }} hidden={hidden("type")}
            onPointerDown={() => { pointerPick.current = Date.now(); }}>
            <legend tabIndex={-1} className={legendCls}>
              {STEP_TITLES.type} <span className="block text-sm font-normal text-teal-500">{category}. Pick the closest one, or Not sure.</span>
            </legend>
            <div key={category} className="flex flex-wrap gap-2">
              {[...subs, NOT_SURE].map((name) => (
                <label key={name} className={chip}>
                  <input type="radio" name="subcategory" value={name} required className="sr-only"
                    onChange={() => { setErrors((p) => ({ ...p, subcategory: "" })); picked("type"); }} />
                  <span>{name}</span>
                </label>
              ))}
            </div>
            <FieldError id="subcategory" msg={errors.subcategory} />
          </fieldset>
        ) : null}

        {/* 4. Business */}
        <fieldset ref={(el) => { stepRefs.current.business = el; }} hidden={hidden("business")} className="space-y-4">
          <legend tabIndex={-1} className={legendCls}>{STEP_TITLES.business}</legend>
          <label className="block">
            <span className={label}>Business name</span>
            <input name="businessName" required minLength={2} autoComplete="organization" className={field} placeholder="Your business" {...err("businessName")} />
            <FieldError id="businessName" msg={errors.businessName} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Website <span className={optional}>(if you have one)</span></span>
              <input name="website" type="text" inputMode="url" autoComplete="url" className={field} placeholder="yourbusiness.com" />
            </label>
            <label className="block">
              <span className={label}>Business phone</span>
              <input name="businessPhone" type="tel" required autoComplete="tel" className={field} placeholder="780-555-0100" {...err("businessPhone")} />
              <FieldError id="businessPhone" msg={errors.businessPhone} />
            </label>
          </div>
          <label className="block">
            <span className={label}>What do you do?</span>
            <textarea name="description" required rows={3} maxLength={2000} className={field} placeholder="A few lines about your business, what you offer and who you serve." {...err("description")} />
            <FieldError id="description" msg={errors.description} />
          </label>
          <label className="block">
            <span className={label}>Hours</span>
            <input name="hours" required maxLength={500} className={field} placeholder="Mon to Fri 9 to 6, or By appointment" {...err("hours")} />
            <FieldError id="hours" msg={errors.hours} />
          </label>
        </fieldset>

        {/* 5. You */}
        <fieldset ref={(el) => { stepRefs.current.you = el; }} hidden={hidden("you")} className="space-y-4">
          <legend tabIndex={-1} className={legendCls}>{STEP_TITLES.you}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Your name</span>
              <input name="contactName" required minLength={2} autoComplete="name" className={field} placeholder="Your name" {...err("contactName")} />
              <FieldError id="contactName" msg={errors.contactName} />
            </label>
            <label className="block">
              <span className={label}>Email</span>
              <input name="email" type="email" required autoComplete="email" className={field} placeholder="you@business.com" {...err("email")} />
              <FieldError id="email" msg={errors.email} />
            </label>
          </div>
          <label className="block">
            <span className={label}>Your phone <span className={optional}>(optional)</span></span>
            <input name="phone" type="tel" autoComplete="tel" className={field} placeholder="780-555-0100" />
          </label>
          <label className="block">
            <span className={label}>Anything else? <span className={optional}>(optional)</span></span>
            <textarea name="notes" rows={3} maxLength={5000} className={field} placeholder="Questions, or anything we should know." />
          </label>
        </fieldset>

        {serverError && (
          <div role="alert" className="rounded-xl border border-coral bg-coral/5 px-4 py-3 text-sm text-coral">{serverError}</div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
          {ready && index > 0 && (
            <button type="button" onClick={() => go(steps[index - 1])} className="btn-ghost min-h-[44px]">Back</button>
          )}
          {ready && !isLast ? (
            <button key="next" type="button" onClick={(e) => { e.preventDefault(); nextStep(); }} disabled={current === "where" && outside} className="btn-primary min-h-[44px] disabled:opacity-50">
              Next
            </button>
          ) : (
            <button key="send" type="submit" disabled={state === "sending"} className="btn-primary min-h-[44px] disabled:opacity-60">
              {state === "sending" ? "Sending…" : "Send my request"}
            </button>
          )}
          {ready && current === "where" && outside && (
            <span className="text-sm text-coral">Outside our area, so this can&apos;t be sent.</span>
          )}
        </div>
      </form>
    </div>
  );
}
