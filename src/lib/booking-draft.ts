import { cabin } from "@/content/cabin";
import { isIsoDate } from "@/lib/dates";

const KEY = "loony-booking-draft";

export type BookingDraft = {
  checkIn: string;
  checkOut: string;
  guests: number;
  name: string;
  email: string;
  phone: string;
  addressLine: string;
  city: string;
  region: string;
  postalCode: string;
  licensePlate: string;
  message: string;
  pontoon: boolean;
  pontoonDays: number;
};

export function saveDraft(draft: BookingDraft) {
  sessionStorage.setItem(KEY, JSON.stringify(draft));
}

export function readDraft(): BookingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<BookingDraft> & { pontoonAccepted?: boolean };
    const guests = Number(data.guests);
    const pontoonDays = Number(data.pontoonDays);
    return {
      checkIn: String(data.checkIn ?? ""),
      checkOut: String(data.checkOut ?? ""),
      guests: Number.isInteger(guests) ? Math.min(cabin.maxGuests, Math.max(0, guests)) : 0,
      name: String(data.name ?? ""),
      email: String(data.email ?? ""),
      phone: String(data.phone ?? ""),
      addressLine: String(data.addressLine ?? ""),
      city: String(data.city ?? ""),
      region: String(data.region ?? ""),
      postalCode: String(data.postalCode ?? ""),
      licensePlate: String(data.licensePlate ?? ""),
      message: String(data.message ?? ""),
      pontoon: data.pontoon === true || data.pontoonAccepted === true,
      pontoonDays: Number.isInteger(pontoonDays) ? Math.min(7, Math.max(0, pontoonDays)) : 0,
    };
  } catch {
    return null;
  }
}

export function clearDraft() {
  sessionStorage.removeItem(KEY);
}

export function bookingSearch(input: { checkIn: string; checkOut: string; pontoon: boolean; pontoonDays: number }) {
  const query = new URLSearchParams();
  if (isIsoDate(input.checkIn)) query.set("checkIn", input.checkIn);
  if (isIsoDate(input.checkOut) && input.checkOut > input.checkIn) query.set("checkOut", input.checkOut);
  if (input.pontoon) query.set("pontoon", "1");
  if (Number.isInteger(input.pontoonDays) && input.pontoonDays >= 1 && input.pontoonDays <= 7) {
    query.set("pontoonDays", String(input.pontoonDays));
  }
  return query;
}

export function bookletHref(input: { checkIn: string; checkOut: string; pontoon: boolean; pontoonDays: number }) {
  const query = bookingSearch(input).toString();
  return query ? `/pontoon?${query}` : "/pontoon";
}

export function datesFromSearch(params: URLSearchParams) {
  const checkIn = params.get("checkIn") ?? "";
  if (!isIsoDate(checkIn)) return null;
  const checkOut = params.get("checkOut") ?? "";
  const days = Number(params.get("pontoonDays"));
  return {
    checkIn,
    checkOut: isIsoDate(checkOut) && checkOut > checkIn ? checkOut : "",
    pontoon: params.get("pontoon") === "1",
    pontoonDays: Number.isInteger(days) && days >= 1 && days <= 7 ? days : 0,
  };
}
