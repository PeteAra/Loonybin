export const HOST_TEST_MESSAGE = "HOST_TEST_CHARGE";

export type BookingStatus = "pending" | "approved" | "paid" | "declined" | "expired";

export type Booking = {
  id: string;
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
  status: BookingStatus;
  amountCents: number | null;
  pontoonCents: number;
  pontoonDays: number;
  pontoonTermsAcceptedAt: string | null;
  stripeSessionId: string | null;
  paymentUrl: string | null;
  holdExpiresAt: string | null;
  createdAt: string;
};

export type DateBlock = {
  id: string;
  startDate: string;
  endDate: string;
  reason: string;
};
