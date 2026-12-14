import { cabin } from "@/content/cabin";
import { nightsBetween } from "@/lib/dates";

export type Quote = {
  nights: number;
  nightlyCents: number;
  cleaningCents: number;
  taxCents: number;
  pontoonDays: number;
  pontoonCents: number;
  pontoonTaxCents: number;
  totalCents: number;
  airbnbTotalCents: number;
  savingsCents: number;
  placeholder: boolean;
};

function listCents(dollars: number) {
  return Math.round(dollars * 100);
}

/** Cleaning stays at the Airbnb amount minus the host fee. The nightly rate is set on its own. */
function withoutHostFee(cents: number) {
  const keep = 10000 - Math.round(cabin.pricing.hostFeeRate * 10000);
  return Math.round((cents * keep) / 10000);
}

function taxOn(beforeTaxCents: number) {
  return Math.round(beforeTaxCents * cabin.pricing.taxRate);
}

export function listedNightly() {
  const airbnbCents = listCents(cabin.pricing.airbnbNightlyRate);
  const siteCents = listCents(cabin.pricing.nightlyRate);
  return { airbnbCents, siteCents, savingsCents: airbnbCents - siteCents };
}

/** Most boat days this stay can include. The table stops at 7, and the boat can't outlast the cabin. */
export function pontoonDayLimit(nights: number) {
  if (!cabin.pontoon.enabled || nights < 1) return 0;
  return Math.min(7, nights);
}

/** Boat price for a chosen day count. Eight days and longer are not priced. */
export function pontoonForDays(days: number) {
  if (!cabin.pontoon.enabled || !Number.isInteger(days) || days < 1 || days > 7) return null;
  const tiers = cabin.pontoon.totalsByDays;
  if (!(days in tiers)) return null;
  const cents = listCents(tiers[days as keyof typeof tiers]);
  return {
    days,
    cents,
    taxCents: Math.round(cents * cabin.pontoon.salesTaxRate),
  };
}

export function quoteStay(checkIn: string, checkOut: string, pontoonDays = 0): Quote {
  const nights = nightsBetween(checkIn, checkOut);
  if (nights <= 0) throw new Error("Choose a checkout date after check-in.");
  if (nights < cabin.stay.minNights) {
    throw new Error(`Minimum stay is ${cabin.stay.minNights} nights.`);
  }
  if (nights > 60) throw new Error("For a stay longer than 60 nights, write the host directly.");
  const days = pontoonDays;
  let boat: ReturnType<typeof pontoonForDays> = null;
  if (days !== 0) {
    if (!Number.isInteger(days) || days < 1) throw new Error("Choose how many days you want the pontoon.");
    if (days > nights) throw new Error("The pontoon can only be rented on days you are already staying.");
    boat = pontoonForDays(days);
    if (!boat) {
      throw new Error(cabin.pontoon.enabled ? "The pontoon is priced for up to 7 days." : "The pontoon isn't available.");
    }
  }
  const airbnbNightlyCents = listCents(cabin.pricing.airbnbNightlyRate);
  const airbnbCleaningCents = listCents(cabin.pricing.airbnbCleaningFee);
  const nightlyCents = listCents(cabin.pricing.nightlyRate);
  const cleaningCents = withoutHostFee(airbnbCleaningCents);
  const beforeTax = nightlyCents * nights + cleaningCents;
  const taxCents = taxOn(beforeTax);
  const airbnbBeforeTax = airbnbNightlyCents * nights + airbnbCleaningCents;
  const airbnbTotalCents = airbnbBeforeTax + taxOn(airbnbBeforeTax);
  const cabinTotalCents = beforeTax + taxCents;
  const pontoonCents = boat?.cents ?? 0;
  const pontoonTaxCents = boat?.taxCents ?? 0;
  return {
    nights,
    nightlyCents,
    cleaningCents,
    taxCents,
    pontoonDays: boat?.days ?? 0,
    pontoonCents,
    pontoonTaxCents,
    totalCents: cabinTotalCents + pontoonCents + pontoonTaxCents,
    airbnbTotalCents,
    savingsCents: airbnbTotalCents - cabinTotalCents,
    placeholder: cabin.pricing.placeholder,
  };
}

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
