"use client";

import { useEffect, useState } from "react";
import { cabin } from "@/content/cabin";
import { readDraft, saveDraft, clearDraft, type BookingDraft } from "@/lib/booking-draft";
import { formatLong } from "@/lib/dates";
import { formatMoney, quoteStay, type Quote } from "@/lib/pricing";

export function CheckoutModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-bark/45" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="checkout-title" className="relative z-10 max-h-[92vh] w-full max-w-5xl overflow-auto border border-bark/10 bg-paper p-5 text-bark shadow-lg md:p-8">
        <button type="button" aria-label="Close" className="absolute top-3 right-3 grid size-10 place-items-center text-2xl leading-none" onClick={onClose}>
          ×
        </button>
        <CheckoutForm modal />
      </div>
    </div>
  );
}

export function CheckoutForm({ modal = false }: { modal?: boolean }) {
  const [draft, setDraft] = useState<BookingDraft | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = readDraft();
    setDraft(saved);
    if (!saved) return;
    setName(saved.name);
    setEmail(saved.email);
    setPhone(saved.phone);
    setAddressLine(saved.addressLine);
    setCity(saved.city);
    setRegion(saved.region);
    setPostalCode(saved.postalCode);
    setLicensePlate(saved.licensePlate);
  }, []);

  if (draft === undefined) return null;

  const ready = draft && draft.checkIn && draft.checkOut && draft.checkOut > draft.checkIn && (!draft.pontoon || draft.pontoonDays >= 1);
  let quote: Quote | null = null;
  if (ready && draft) {
    try {
      quote = quoteStay(draft.checkIn, draft.checkOut, draft.pontoon ? draft.pontoonDays : 0);
    } catch {
      quote = null;
    }
  }

  if (!draft || !ready || !quote) {
    return (
      <div className={modal ? "" : "bg-paper px-5 py-16 text-bark"}>
        <div className="mx-auto max-w-xl">
          {modal ? null : <a href="/" className="font-serif text-2xl">The Loony'Bin</a>}
          <h1 id="checkout-title" className={modal ? "pr-10 font-serif text-4xl" : "mt-10 font-serif text-4xl"}>Choose your dates first.</h1>
          {modal ? null : <a href="/#booking" className="mt-6 inline-block text-sm underline">Back to the calendar</a>}
        </div>
      </div>
    );
  }

  const filled = [name, email, phone, addressLine, city, region, postalCode, licensePlate].every((value) => value.trim().length > 0);

  function persist(next: Partial<BookingDraft>) {
    const saved = { ...draft!, ...next, message: "" };
    setDraft(saved);
    saveDraft(saved);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!filled || !draft) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/booking-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          checkIn: draft.checkIn,
          checkOut: draft.checkOut,
          guests: draft.guests > 0 ? draft.guests : 0,
          pontoon: draft.pontoon,
          pontoonDays: draft.pontoon ? draft.pontoonDays : 0,
          name,
          email,
          phone,
          addressLine,
          city,
          region,
          postalCode,
          licensePlate,
          message: "",
        }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "The payment page didn't open.");
      clearDraft();
      window.location.assign(data.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The payment page didn't open.");
      setSubmitting(false);
    }
  }

  return (
    <div className={modal ? "" : "bg-paper px-5 py-12 text-bark md:py-16"}>
      <div className={modal ? "" : "mx-auto max-w-5xl"}>
        {modal ? null : <a href="/" className="font-serif text-2xl">The Loony'Bin</a>}
        <h1 id="checkout-title" className={modal ? "pr-10 font-serif text-4xl leading-tight" : "mt-8 font-serif text-4xl leading-tight md:text-5xl"}>Reserve the stay.</h1>
        <p className="mt-3 max-w-xl text-bark/70">The county asks for these details before the nights can be booked.</p>
        <form onSubmit={onSubmit} className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="border border-bark/10 bg-cream p-5 md:p-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" name="name" autoComplete="name" required value={name} onChange={(value) => { setName(value); persist({ name: value }); }} />
              <Field label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(value) => { setEmail(value); persist({ email: value }); }} />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" required value={phone} onChange={(value) => { setPhone(value); persist({ phone: value }); }} className="sm:col-span-2" />
              <Field label="Street address" name="address" autoComplete="street-address" required value={addressLine} onChange={(value) => { setAddressLine(value); persist({ addressLine: value }); }} className="sm:col-span-2" />
              <Field label="City" name="city" autoComplete="address-level2" required value={city} onChange={(value) => { setCity(value); persist({ city: value }); }} />
              <Field label="State" name="state" autoComplete="address-level1" required value={region} onChange={(value) => { setRegion(value); persist({ region: value }); }} />
              <Field label="ZIP" name="postal" autoComplete="postal-code" required value={postalCode} onChange={(value) => { setPostalCode(value); persist({ postalCode: value }); }} />
              <Field label="License plate" name="plate" autoComplete="off" required value={licensePlate} onChange={(value) => { setLicensePlate(value); persist({ licensePlate: value }); }} />
            </div>
            {error ? <p className="mt-4 text-sm text-amber-deep">{error}</p> : null}
            <button type="submit" disabled={!filled || submitting} className="mt-6 w-full rounded-full bg-green-hover px-5 py-3 text-sm text-cream transition-colors duration-200 enabled:hover:bg-black disabled:opacity-40">
              {submitting ? "Opening payment…" : "Pay now and reserve the spots"}
            </button>
            <p className="mt-3 text-xs leading-relaxed text-bark/60">The card form is Stripe. These nights lock when the payment goes through.</p>
          </div>
          <aside className="border border-bark/10 bg-cream p-5 md:p-6">
            <p className="font-serif text-3xl leading-none">{formatMoney(quote.totalCents)}</p>
            <p className="mt-3 text-sm text-bark/70">
              {formatLong(draft.checkIn)} to {formatLong(draft.checkOut)} · {quote.nights} night{quote.nights === 1 ? "" : "s"}{draft.guests >= 1 ? ` · party of ${draft.guests}` : ""}
            </p>
            <dl className="mt-4 space-y-1 border-t border-bark/10 pt-4 text-sm">
              <Line label={`${quote.nights} nights × ${formatMoney(quote.nightlyCents)}`} value={formatMoney(quote.nightlyCents * quote.nights)} />
              <Line label="Cleaning" value={formatMoney(quote.cleaningCents)} />
              <Line label="Lodging tax 9.875%" value={formatMoney(quote.taxCents)} />
              {quote.pontoonCents > 0 ? <Line label={`Pontoon · ${quote.pontoonDays} ${quote.pontoonDays === 1 ? "day" : "days"}`} value={formatMoney(quote.pontoonCents)} /> : null}
              {quote.pontoonCents > 0 ? <Line label="Sales tax 6.875%" value={formatMoney(quote.pontoonTaxCents)} /> : null}
              <Line label="Total" value={formatMoney(quote.totalCents)} strong />
            </dl>
            <p className="mt-3 text-xs text-bark/60">{cabin.stay.minNights}-night minimum. The boat can only be added for days you are already staying.</p>
          </aside>
        </form>
      </div>
    </div>
  );
}

function Field({ label, name, type = "text", autoComplete, required, value, onChange, className = "" }: { label: string; name: string; type?: string; autoComplete?: string; required?: boolean; value: string; onChange: (value: string) => void; className?: string }) {
  return (
    <label className={`block text-sm ${className}`}>
      {label}
      <input name={name} type={type} autoComplete={autoComplete} required={required} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full border border-bark/15 bg-paper px-3 py-2" />
    </label>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "font-medium" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
