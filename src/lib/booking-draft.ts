import { cabin } from "@/content/cabin";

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
