import { cabin } from "@/content/cabin";
import { nightsBetween } from "@/lib/dates";

export type Quote = {
  nights: number;
  nightlyCents: number;
  cleaningCents: number;
  taxCents: number;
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

export function quoteStay(checkIn: string, checkOut: string): Quote {
  const nights = nightsBetween(checkIn, checkOut);
  if (nights <= 0) throw new Error("Choose a checkout date after check-in.");
  if (nights < cabin.stay.minNights) {
    throw new Error(`Minimum stay is ${cabin.stay.minNights} nights.`);
  }
  if (nights > 60) throw new Error("For a stay longer than 60 nights, write the host directly.");
  const airbnbNightlyCents = listCents(cabin.pricing.airbnbNightlyRate);
  const airbnbCleaningCents = listCents(cabin.pricing.airbnbCleaningFee);
  const nightlyCents = listCents(cabin.pricing.nightlyRate);
  const cleaningCents = withoutHostFee(airbnbCleaningCents);
  const beforeTax = nightlyCents * nights + cleaningCents;
  const taxCents = taxOn(beforeTax);
  const airbnbBeforeTax = airbnbNightlyCents * nights + airbnbCleaningCents;
  const airbnbTotalCents = airbnbBeforeTax + taxOn(airbnbBeforeTax);
  const totalCents = beforeTax + taxCents;
  return {
    nights,
    nightlyCents,
    cleaningCents,
    taxCents,
    totalCents,
    airbnbTotalCents,
    savingsCents: airbnbTotalCents - totalCents,
    placeholder: cabin.pricing.placeholder,
  };
}

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
