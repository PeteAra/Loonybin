"use client";

import { useEffect, useMemo, useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import "react-day-picker/style.css";
import { CheckoutModal } from "@/components/CheckoutForm";
import { PriceStamp } from "@/components/PriceStamp";
import { cabin } from "@/content/cabin";
import { bookletHref, datesFromSearch, readDraft, saveDraft, clearDraft, type BookingDraft } from "@/lib/booking-draft";
import { dateFromIso, eachNight, formatIsoFromDate, formatLong, todayInCabinTz } from "@/lib/dates";
import { formatMoney, listedNightly, pontoonDayLimit, pontoonForDays, quoteStay, type Quote } from "@/lib/pricing";

export type PaidStay = { paid: boolean; checkIn: string; checkOut: string };

export function BookingPanel({ paidStay = null }: { paidStay?: PaidStay | null }) {
  const today = todayInCabinTz();
  const [booked, setBooked] = useState<string[]>([]);
  const [loadError, setLoadError] = useState("");
  const [months, setMonths] = useState(1);
  const [range, setRange] = useState<DateRange | undefined>();
  const [hover, setHover] = useState<Date | undefined>();
  const [calendarOpen, setCalendarOpen] = useState(false);
  // const [guestsOpen, setGuestsOpen] = useState(false);
  // const [guests, setGuests] = useState<number | null>(null);
  const [pontoon, setPontoon] = useState(false);
  const [pontoonDays, setPontoonDays] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<PaidStay | null>(paidStay);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "1") return;
    if (readDraft()?.checkIn) setCheckoutOpen(true);
    window.history.replaceState(window.history.state, "", "/#booking");
  }, []);

  useEffect(() => {
    const fromUrl = datesFromSearch(new URLSearchParams(window.location.search));
    const draft = readDraft();
    const saved = fromUrl ?? (draft?.checkIn
      ? { checkIn: draft.checkIn, checkOut: draft.checkOut, pontoon: draft.pontoon, pontoonDays: draft.pontoonDays }
      : null);
    if (!saved?.checkIn) return;
    setRange({ from: dateFromIso(saved.checkIn), to: saved.checkOut ? dateFromIso(saved.checkOut) : undefined });
    // if (draft.guests > 0) setGuests(draft.guests);
    if (saved.pontoon && cabin.pontoon.enabled) setPontoon(true);
    if (saved.pontoonDays > 0) setPontoonDays(saved.pontoonDays);
    if (fromUrl) window.history.replaceState(window.history.state, "", "/#booking");
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const apply = () => setMonths(media.matches ? 2 : 1);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const from = today;
    const to = new Date();
    to.setMonth(to.getMonth() + 18);
    const end = formatIsoFromDate(to);
    void fetch(`/api/availability?from=${from}&to=${end}`)
      .then(async (response) => {
        const data = (await response.json()) as { booked?: string[]; error?: string };
        if (!response.ok) throw new Error(data.error || "Availability couldn't be loaded.");
        setBooked(data.booked ?? []);
      })
      .catch((error: Error) => setLoadError(error.message));
  }, [today]);

  useEffect(() => {
    if (!confirmation) return;
    if (confirmation.paid) clearDraft();
    const node = document.getElementById("booking");
    node?.scrollIntoView({ block: "start" });
  }, [confirmation]);

  const checkIn = range?.from ? formatIsoFromDate(range.from) : "";
  const checkOut = range?.to ? formatIsoFromDate(range.to) : "";
  const taken = useMemo(() => new Set(booked), [booked]);

  let cabinQuote: Quote | null = null;
  let quoteError = "";
  if (checkIn && checkOut && checkOut > checkIn && !eachNight(checkIn, checkOut).some((night) => taken.has(night))) {
    try {
      cabinQuote = quoteStay(checkIn, checkOut);
    } catch (error) {
      cabinQuote = null;
      quoteError = error instanceof Error ? error.message : "";
    }
  }
  const maxBoatDays = cabinQuote ? pontoonDayLimit(cabinQuote.nights) : 0;
  const chosenDays = pontoon && pontoonDays && pontoonDays >= 1 && pontoonDays <= maxBoatDays ? pontoonDays : null;
  let quote: Quote | null = cabinQuote;
  if (cabinQuote && chosenDays) {
    try {
      quote = quoteStay(checkIn, checkOut, chosenDays);
    } catch (error) {
      quote = cabinQuote;
      quoteError = error instanceof Error ? error.message : "";
    }
  }
  // const canReserve = Boolean(quote) && guests != null && (!pontoon || chosenDays != null);
  const canReserve = Boolean(quote) && (!pontoon || chosenDays != null);

  function onSelect(next: DateRange | undefined) {
    setNotice("");
    if (!next?.from) {
      setRange(undefined);
      return;
    }
    if (range?.from && !range.to && next.to) {
      const existing = formatIsoFromDate(range.from);
      const clicked = formatIsoFromDate(next.from) === existing ? formatIsoFromDate(next.to) : formatIsoFromDate(next.from);
      if (clicked === existing) {
        setHover(undefined);
        setRange(undefined);
        return;
      }
      if (clicked < existing) {
        setRange({ from: dateFromIso(clicked) });
        return;
      }
      if (eachNight(existing, clicked).length < cabin.stay.minNights) return;
    }
    const from = formatIsoFromDate(next.from);
    if (from < today || taken.has(from)) {
      setRange(undefined);
      setNotice("That night is already taken.");
      return;
    }
    if (!next.to || formatIsoFromDate(next.to) === from) {
      setRange({ from: next.from });
      return;
    }
    const to = formatIsoFromDate(next.to);
    if (eachNight(from, to).some((night) => taken.has(night))) {
      setRange({ from: next.from });
      setNotice("Those nights include a booked date. You can still check out on a taken morning.");
      return;
    }
    try {
      quoteStay(from, to);
      setNotice("");
      setRange(next);
      setCalendarOpen(false);
    } catch (error) {
      setRange(next);
      setNotice(error instanceof Error ? error.message : "Those dates don't work.");
    }
  }

  function draftFromCard(): BookingDraft {
    const existing = readDraft();
    return {
      checkIn,
      checkOut,
      // guests: guests ?? 0,
      guests: 0,
      name: existing?.name ?? "",
      email: existing?.email ?? "",
      phone: existing?.phone ?? "",
      addressLine: existing?.addressLine ?? "",
      city: existing?.city ?? "",
      region: existing?.region ?? "",
      postalCode: existing?.postalCode ?? "",
      licensePlate: existing?.licensePlate ?? "",
      message: "",
      pontoon,
      pontoonDays: pontoonDays ?? 0,
    };
  }

  useEffect(() => {
    if (confirmation || !checkIn) return;
    saveDraft(draftFromCard());
  }, [checkIn, checkOut, pontoon, pontoonDays, confirmation]);

  function reserve() {
    if (!canReserve) return;
    saveDraft(draftFromCard());
    setCheckoutOpen(true);
  }

  function previewPart(date: Date) {
    if (!range?.from || range.to || !hover) return "";
    const iso = formatIsoFromDate(date);
    const start = formatIsoFromDate(range.from);
    const end = formatIsoFromDate(hover);
    if (end <= start) return "";
    if (iso === start) return "start";
    if (iso === end) return "end";
    if (iso > start && iso < end) return "middle";
    return "";
  }

  // Mobile sticky bar copy. The bar is commented out below.
  // const summary = quote
  //   ? `${quote.nights} night${quote.nights === 1 ? "" : "s"} · ${formatMoney(quote.totalCents)}`
  //   : checkIn
  //     ? "Choose a checkout date"
  //     : "Select dates";

  if (confirmation) {
    return (
      <section id="booking" className="section-anchor bg-paper px-5 py-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="border border-bark/10 bg-cream p-6 md:p-10">
            <h2 className="font-serif text-4xl leading-tight md:text-5xl">
              {confirmation.paid ? "You're booked." : "We're still confirming payment."}
            </h2>
            {confirmation.checkIn && confirmation.checkOut ? (
              <p className="mt-4 text-lg">
                {formatLong(confirmation.checkIn)} to {formatLong(confirmation.checkOut)}
              </p>
            ) : (
              <p className="mt-4 text-lg text-bark/70">The payment page closed. This will update when the card payment is confirmed.</p>
            )}
            {confirmation.paid ? <p className="mt-2 text-sm text-bark/70">These nights are booked.</p> : null}
            <button
              type="button"
              className="mt-8 text-sm underline"
              onClick={() => {
                setConfirmation(null);
                window.history.replaceState(window.history.state, "", "/#booking");
              }}
            >
              Check other dates
            </button>
          </div>
        </div>
      </section>
    );
  }

  /* Guest count — restore under the date fields.
  <div className="relative mt-3">
    <button type="button" className="flex w-full items-center justify-between rounded-2xl border border-bark/15 px-4 py-3 text-left hover:bg-paper" onClick={() => setGuestsOpen((open) => !open)} aria-expanded={guestsOpen}>
      <span>
        <span className="block text-xs uppercase tracking-[0.16em] text-bark/60">Guests</span>
        <span className="mt-1 block text-sm">{guests == null ? "Add guests" : guests}</span>
      </span>
    </button>
    {guestsOpen ? (
      <div className="absolute inset-x-0 top-full z-20 mt-2 border border-bark/10 bg-paper p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span id="guests-label" className="text-sm">Guests</span>
          <div className="flex items-center gap-3">
            <button type="button" className="h-9 w-9 border border-bark/20" aria-label="Fewer guests" onClick={() => setGuests((count) => (count == null ? null : Math.max(1, count - 1)))}>–</button>
            <span aria-live="polite" aria-labelledby="guests-label">{guests ?? "–"}</span>
            <button type="button" className="h-9 w-9 border border-bark/20 disabled:opacity-40" aria-label="More guests" disabled={guests != null && guests >= cabin.maxGuests} onClick={() => setGuests((count) => Math.min(cabin.maxGuests, (count ?? 0) + 1))}>+</button>
          </div>
        </div>
        <p className="mt-2 text-xs text-bark/60">Up to {cabin.maxGuests} guests. The rate is for the cabin, not per person.</p>
      </div>
    ) : null}
  </div>
  */

  return (
    <section id="booking" className="section-anchor bg-paper px-5 py-16 md:py-24">
      <div className="mx-auto max-w-xl">
        <p className="text-xs uppercase tracking-[0.22em] text-moss">Book</p>
        <h2 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">Check the lake calendar.</h2>
        <p className="mt-4 text-lg text-bark/80">Pick your dates and reserve.</p>

        <div className="relative mt-8 border border-bark/10 bg-cream p-5 md:p-6">
          <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-bark/15">
            <button type="button" className="px-4 py-3 text-left hover:bg-paper" onClick={() => { /* setGuestsOpen(false); */ setCalendarOpen(true); }}>
              <span className="block text-xs uppercase tracking-[0.16em] text-bark/60">Check-in</span>
              <span className="mt-1 block text-sm">{checkIn ? formatLong(checkIn) : "Add date"}</span>
            </button>
            <button type="button" className="border-l border-bark/15 px-4 py-3 text-left hover:bg-paper" onClick={() => { /* setGuestsOpen(false); */ setCalendarOpen(true); }}>
              <span className="block text-xs uppercase tracking-[0.16em] text-bark/60">Checkout</span>
              <span className="mt-1 block text-sm">{checkOut ? formatLong(checkOut) : "Add date"}</span>
            </button>
          </div>

          {loadError ? <p className="mt-4 text-sm">{loadError}</p> : null}
          {notice || quoteError ? <p className="mt-4 text-sm text-amber-deep">{notice || quoteError}</p> : null}

          <div className="mt-5">
            <PriceHeading quote={quote} checkIn={checkIn} checkOut={checkOut} />
            {quote ? <PriceLines quote={quote} /> : null}
          </div>

          {cabin.pontoon.enabled && maxBoatDays > 0 ? (
            <div id="pontoon-addon" className="scroll-mt-28 mt-5 border border-bark/10 bg-paper px-4 py-4">
              <div className="flex items-center justify-between gap-4">
                <p id="pontoon-heading" className="font-serif text-2xl leading-tight">Add pontoon rental</p>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pontoon}
                  aria-labelledby="pontoon-heading"
                  onClick={() => setPontoon((on) => !on)}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-200 ${pontoon ? "bg-green-hover" : "bg-neutral-300"}`}
                >
                  <span className={`absolute top-1 left-1 size-6 rounded-full bg-cream shadow-sm transition-transform ${pontoon ? "translate-x-6" : ""}`} />
                </button>
              </div>
              <div className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${pontoon ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className="overflow-hidden" inert={pontoon ? undefined : true}>
                  <div className="pt-4">
                    <p className="text-sm">How many days</p>
                    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pontoon days">
                      {Array.from({ length: maxBoatDays }, (_, index) => index + 1).map((day) => {
                        const offer = pontoonForDays(day);
                        const selected = chosenDays === day;
                        return (
                          <button
                            key={day}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setPontoonDays(day)}
                            className={`min-w-16 rounded-full border px-3 py-2 text-sm transition-colors duration-200 hover:border-black hover:bg-black hover:text-cream ${selected ? "border-green-hover bg-green-hover text-cream" : "border-bark/20 bg-cream"}`}
                          >
                            {day} {day === 1 ? "day" : "days"}
                            {offer ? <span className="mt-0.5 block text-xs opacity-80">{formatMoney(offer.cents)}</span> : null}
                          </button>
                        );
                      })}
                    </div>
                    {maxBoatDays < (cabinQuote?.nights ?? 0) ? <p className="mt-2 text-xs text-bark/60">Priced up to 7 days.</p> : null}
                    <p className="mt-3 text-xs text-bark/70">
                      Please review the{" "}
                      <a href={bookletHref({ checkIn, checkOut, pontoon, pontoonDays: pontoonDays ?? 0 })} target="_blank" rel="noopener noreferrer" className="text-[#2457c5] underline">
                        boat booklet
                      </a>
                      .
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div id="pontoon-addon" className="absolute h-0 w-0 overflow-hidden" />
          )}

          <button type="button" disabled={!canReserve} onClick={reserve} className="mt-5 w-full rounded-full bg-green-hover px-5 py-3 text-sm text-cream transition-colors duration-200 enabled:hover:bg-black disabled:opacity-40">
            Reserve
          </button>
          <p className="mt-3 text-xs leading-relaxed text-bark/60">
            {cabin.stay.minNights}-night minimum. The next page takes the county details, then the card form is Stripe.
          </p>
        </div>
      </div>

      {calendarOpen ? (
        <dialog
          open
          aria-label="Choose dates"
          className="booking-dialog fixed top-1/2 left-1/2 z-[70] max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-auto border border-bark/10 bg-cream p-4 text-bark md:p-6"
          onCancel={(event) => {
            event.preventDefault();
            setCalendarOpen(false);
          }}
          onMouseLeave={() => setHover(undefined)}
        >
          <div className="mb-4 flex items-center justify-between">
            <p className="font-serif text-2xl">Dates</p>
            <button type="button" className="text-sm underline" onClick={() => setCalendarOpen(false)}>Close</button>
          </div>
          <DayPicker
            mode="range"
            selected={range}
            onSelect={onSelect}
            resetOnSelect
            numberOfMonths={months}
            navLayout="around"
            disabled={{ before: dateFromIso(today) }}
            excludeDisabled
            modifiers={{
              booked: booked.map(dateFromIso),
              previewStart: (date: Date) => previewPart(date) === "start",
              previewMiddle: (date: Date) => previewPart(date) === "middle",
              previewEnd: (date: Date) => previewPart(date) === "end",
            }}
            modifiersClassNames={{ booked: "day-booked", previewStart: "day-preview-start", previewMiddle: "day-preview-middle", previewEnd: "day-preview-end" }}
            onDayMouseEnter={(day) => setHover(day)}
            onDayMouseLeave={() => setHover(undefined)}
            className="cabin-calendar cabin-calendar-modal"
            startMonth={dateFromIso(today)}
          />
        </dialog>
      ) : null}
      {calendarOpen ? <button type="button" aria-label="Close dates" className="fixed inset-0 z-[60] bg-bark/30" onClick={() => setCalendarOpen(false)} /> : null}

      {/* Mobile sticky bar: "Select dates" and Reserve. Hidden on desktop with md:hidden.
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-bark/10 bg-paper/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm">{summary}</p>
          <button type="button" disabled={!canReserve} onClick={reserve} className="rounded-full bg-green-hover px-4 py-2 text-sm text-cream transition-colors duration-200 enabled:hover:bg-black disabled:opacity-40">
            Reserve
          </button>
        </div>
      </div>
      */}
      {checkoutOpen ? <CheckoutModal onClose={() => setCheckoutOpen(false)} /> : null}
    </section>
  );
}

// function PriceHeading({ quote, guests, checkIn, checkOut }: { quote: Quote | null; guests: number | null; checkIn: string; checkOut: string }) {
function PriceHeading({ quote, checkIn, checkOut }: { quote: Quote | null; checkIn: string; checkOut: string }) {
  const nightly = listedNightly();
  const price = quote ? formatMoney(quote.totalCents) : formatMoney(nightly.siteCents);
  const detail = quote
    // ? `${quote.nights} night${quote.nights === 1 ? "" : "s"}${guests ? ` · party of ${guests}` : ""} · ${formatLong(checkIn)} to ${formatLong(checkOut)}`
    ? `${quote.nights} night${quote.nights === 1 ? "" : "s"} · ${formatLong(checkIn)} to ${formatLong(checkOut)}`
    : checkIn
      ? "Choose a checkout date"
      : "Per night. Select check-in and the morning you leave.";

  return (
    <div className="relative">
      <div className="min-h-[9rem] pr-36">
        <p className="font-serif text-4xl leading-none">{price}</p>
        <PriceStamp
          airbnbCents={quote ? quote.airbnbTotalCents : nightly.airbnbCents}
          savingsCents={quote ? quote.savingsCents : nightly.savingsCents}
          unit={quote ? undefined : "night"}
        />
      </div>
      <p className="text-sm text-bark/65">{detail}</p>
    </div>
  );
}

function PriceLines({ quote }: { quote: Quote }) {
  return (
    <dl className="mt-4 space-y-1 border-y border-bark/10 py-3 text-sm">
      <Row label={`${quote.nights} nights × ${formatMoney(quote.nightlyCents)}`} value={formatMoney(quote.nightlyCents * quote.nights)} />
      <Row label="Cleaning" value={formatMoney(quote.cleaningCents)} />
      <Row label="Lodging tax 9.875%" value={formatMoney(quote.taxCents)} />
      {quote.pontoonCents > 0 ? <Row label={`Pontoon · ${quote.pontoonDays} ${quote.pontoonDays === 1 ? "day" : "days"}`} value={formatMoney(quote.pontoonCents)} /> : null}
      {quote.pontoonCents > 0 ? <Row label="Sales tax 6.875%" value={formatMoney(quote.pontoonTaxCents)} /> : null}
      <Row label="Total" value={formatMoney(quote.totalCents)} strong />
      <p className="pt-1 text-xs text-bark/60">Lodging tax is 9.875% on the nights and the cleaning fee.{quote.pontoonCents > 0 ? " Sales tax is 6.875% on the boat." : ""}</p>
    </dl>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "font-medium" : ""}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
