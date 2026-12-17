import crypto from "node:crypto";
import { cabin } from "@/content/cabin";
import { airbnbRanges, buildIcs, type DateRange } from "@/lib/airbnb";
import { getDatabase, type Database } from "@/lib/db";
import {
  addIsoDays,
  eachNight,
  isIsoDate,
  nightsBetween,
  rangesOverlap,
  todayInCabinTz,
} from "@/lib/dates";
import { sendApprovedEmail, sendCheckInReminder, sendDeclinedEmail, sendPaidEmails, sendRequestEmails } from "@/lib/email";
import { pontoonDayLimit, quoteStay } from "@/lib/pricing";
import { siteUrl } from "@/lib/site";
import { getStripe } from "@/lib/stripe";
import { signToken } from "@/lib/tokens";
import { HOST_TEST_MESSAGE, type Booking, type BookingStatus, type DateBlock } from "@/lib/booking-types";

export type { Booking, BookingStatus, DateBlock };

type Query = Database["query"];

export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

type RequestInput = {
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
};

const nowIso = () => new Date().toISOString();

function mapBooking(row: Record<string, unknown>): Booking {
  return {
    id: String(row.id),
    checkIn: String(row.check_in),
    checkOut: String(row.check_out),
    guests: Number(row.guests ?? 0),
    name: String(row.guest_name),
    email: String(row.email),
    phone: String(row.phone ?? ""),
    addressLine: String(row.address_line ?? ""),
    city: String(row.city ?? ""),
    region: String(row.region ?? ""),
    postalCode: String(row.postal_code ?? ""),
    licensePlate: String(row.license_plate ?? ""),
    message: String(row.message ?? ""),
    status: String(row.status) as BookingStatus,
    amountCents: row.amount_cents == null ? null : Number(row.amount_cents),
    pontoonCents: Number(row.pontoon_cents ?? 0),
    pontoonDays: Number.isInteger(Number(row.pontoon_days)) ? Number(row.pontoon_days) : 0,
    pontoonTermsAcceptedAt: row.pontoon_terms_accepted_at ? String(row.pontoon_terms_accepted_at) : null,
    stripeSessionId: row.stripe_session_id ? String(row.stripe_session_id) : null,
    paymentUrl: row.payment_url ? String(row.payment_url) : null,
    holdExpiresAt: row.hold_expires_at ? String(row.hold_expires_at) : null,
    createdAt: String(row.created_at),
  };
}

function mapBlock(row: Record<string, unknown>): DateBlock {
  return {
    id: String(row.id),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    reason: String(row.reason ?? ""),
  };
}

async function expireHolds(query: Query) {
  await query(`UPDATE booking_requests SET status = 'expired' WHERE status = 'approved' AND hold_expires_at <= $1`, [
    nowIso(),
  ]);
}

async function localConflict(query: Query, checkIn: string, checkOut: string, exceptId = "") {
  const rows = await query(
    `SELECT id FROM booking_requests
     WHERE ($1 = '' OR id <> $1)
       AND message <> '${HOST_TEST_MESSAGE}'
       AND (status = 'paid' OR (status = 'approved' AND hold_expires_at > $2))
       AND check_in < $4 AND check_out > $3
     UNION ALL
     SELECT id FROM date_blocks
     WHERE start_date < $4 AND end_date > $3
     LIMIT 1`,
    [exceptId, nowIso(), checkIn, checkOut],
  );
  return rows.length > 0;
}

async function outsideConflict(checkIn: string, checkOut: string) {
  const ranges = await airbnbRanges();
  return ranges.some((range) => rangesOverlap(checkIn, checkOut, range.start, range.end));
}

export function validateRequest(body: Partial<RequestInput>): RequestInput {
  const checkIn = String(body.checkIn ?? "");
  const checkOut = String(body.checkOut ?? "");
  const guests = body.guests == null ? 0 : Number(body.guests);
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const addressLine = String(body.addressLine ?? "").trim();
  const city = String(body.city ?? "").trim();
  const region = String(body.region ?? "").trim();
  const postalCode = String(body.postalCode ?? "").trim();
  const licensePlate = String(body.licensePlate ?? "").trim();
  const message = String(body.message ?? "").trim();

  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) throw new HttpError("Choose check-in and check-out dates.");
  if (checkIn < todayInCabinTz()) throw new HttpError("Check-in can't be in the past.");
  if (!Number.isInteger(guests) || guests < 0 || guests > cabin.maxGuests) {
    throw new HttpError(`Guest count has to be from 0 to ${cabin.maxGuests}.`);
  }
  if (name.length < 1 || name.length > 120) throw new HttpError("Add the name for the reservation.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpError("Add a valid email.");
  if (phone.replace(/\D/g, "").length < 7 || phone.length > 40) throw new HttpError("Add a phone number.");
  if (addressLine.length < 1 || addressLine.length > 160) throw new HttpError("Add the street address.");
  if (city.length < 1 || city.length > 80) throw new HttpError("Add the city.");
  if (region.length < 2 || region.length > 40) throw new HttpError("Add the state.");
  if (!/^\d{5}(-\d{4})?$/.test(postalCode)) throw new HttpError("Add a ZIP code.");
  if (licensePlate.length < 1 || licensePlate.length > 12) throw new HttpError("Add the license plate.");
  if (message.length > 2000) throw new HttpError("The note is too long.");
  quoteStay(checkIn, checkOut);
  return { checkIn, checkOut, guests, name, email, phone, addressLine, city, region, postalCode, licensePlate, message };
}

export async function createRequest(input: RequestInput) {
  const db = await getDatabase();
  const booking = await db.transaction(async (query) => {
    await query(`SELECT pg_advisory_xact_lock(482910)`);
    await expireHolds(query);
    if ((await localConflict(query, input.checkIn, input.checkOut)) || (await outsideConflict(input.checkIn, input.checkOut))) {
      throw new HttpError("Those nights are already taken.", 409);
    }
    const quote = quoteStay(input.checkIn, input.checkOut);
    const rows = await query(
      `INSERT INTO booking_requests
        (id, check_in, check_out, guests, guest_name, email, phone, message, status, amount_cents, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9,$10)
       RETURNING *`,
      [
        crypto.randomUUID(),
        input.checkIn,
        input.checkOut,
        input.guests,
        input.name,
        input.email,
        input.phone,
        input.message,
        quote.totalCents,
        nowIso(),
      ],
    );
    return mapBooking(rows[0]);
  });

  const reviewUrl = `${siteUrl()}/host/decide?token=${encodeURIComponent(signToken({ id: booking.id, action: "review", exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }))}`;
  try {
    await sendRequestEmails({ ...booking, reviewUrl });
  } catch (error) {
    console.error("Request email failed", error);
  }
  return booking;
}

export async function startCheckout(input: RequestInput & { pontoon: boolean; pontoonDays: number }) {
  if (!getStripe()) throw new HttpError("Card payments aren't available yet.", 503);
  const pontoonDays = input.pontoon ? input.pontoonDays : 0;
  const quote = quoteStay(input.checkIn, input.checkOut, pontoonDays);
  if (input.pontoon && quote.pontoonDays < 1) {
    throw new HttpError("Choose how many days you want the pontoon.", 400);
  }
  const db = await getDatabase();
  const hold = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const booking = await db.transaction(async (query) => {
    await query(`SELECT pg_advisory_xact_lock(482910)`);
    await expireHolds(query);
    if ((await localConflict(query, input.checkIn, input.checkOut)) || (await outsideConflict(input.checkIn, input.checkOut))) {
      throw new HttpError("Those nights are already taken.", 409);
    }
    const rows = await query(
      `INSERT INTO booking_requests
        (id, check_in, check_out, guests, guest_name, email, phone, address_line, city, region, postal_code, license_plate, message, status, amount_cents, pontoon_cents, pontoon_days, pontoon_terms_accepted_at, hold_expires_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'approved',$14,$15,$16,NULL,$17,$18)
       RETURNING *`,
      [
        crypto.randomUUID(),
        input.checkIn,
        input.checkOut,
        input.guests,
        input.name,
        input.email,
        input.phone,
        input.addressLine,
        input.city,
        input.region,
        input.postalCode,
        input.licensePlate,
        input.message,
        quote.totalCents,
        quote.pontoonCents,
        quote.pontoonDays,
        hold,
        nowIso(),
      ],
    );
    return mapBooking(rows[0]);
  });

  try {
    const url = await ensurePaymentLink(booking);
    return { url };
  } catch (error) {
    const current = await getBooking(booking.id);
    await expireStripeSession(current?.stripeSessionId ?? null);
    await releaseUnpaid(booking.id);
    throw error;
  }
}

async function releaseUnpaid(id: string) {
  const db = await getDatabase();
  await db.query(
    `UPDATE booking_requests
     SET status = 'expired', stripe_session_id = NULL, payment_url = NULL
     WHERE id = $1 AND status = 'approved'`,
    [id],
  );
}

export async function bookingFromCheckoutSession(sessionId: string) {
  if (!sessionId || sessionId.length > 200 || sessionId.includes("{")) return null;
  const stripe = getStripe();
  if (!stripe) return { paid: false, checkIn: "", checkOut: "" };
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const bookingId = session.metadata?.bookingId ?? "";
    if (!bookingId) return { paid: false, checkIn: "", checkOut: "" };
    if (session.payment_status === "paid") {
      try {
        await markPaid(bookingId);
      } catch {
        // Already paid, or the webhook won the race.
      }
    }
    const booking = await getBooking(bookingId);
    if (!booking) return { paid: false, checkIn: "", checkOut: "" };
    return { paid: booking.status === "paid", checkIn: booking.checkIn, checkOut: booking.checkOut };
  } catch {
    console.error("Checkout return failed");
    return { paid: false, checkIn: "", checkOut: "" };
  }
}

export async function getBooking(id: string) {
  const db = await getDatabase();
  const rows = await db.query(`SELECT * FROM booking_requests WHERE id = $1`, [id]);
  return rows[0] ? mapBooking(rows[0]) : null;
}

export async function approveBooking(id: string) {
  const db = await getDatabase();
  const result = await db.transaction(async (query) => {
    await query(`SELECT pg_advisory_xact_lock(482910)`);
    await expireHolds(query);
    const rows = await query(`SELECT * FROM booking_requests WHERE id = $1`, [id]);
    const existing = rows[0] ? mapBooking(rows[0]) : null;
    if (!existing) throw new HttpError("Request not found.", 404);
    if (existing.status === "paid") throw new HttpError("This stay is already paid.", 409);
    if (existing.status === "declined" || existing.status === "expired") {
      throw new HttpError("This request is closed.", 409);
    }
    if (existing.status === "approved") return { booking: existing, created: false };
    if ((await localConflict(query, existing.checkIn, existing.checkOut, existing.id)) || (await outsideConflict(existing.checkIn, existing.checkOut))) {
      throw new HttpError("Those nights were just taken.", 409);
    }
    const quote = quoteStay(existing.checkIn, existing.checkOut);
    const hold = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const updated = await query(
      `UPDATE booking_requests
       SET status = 'approved', amount_cents = $2, hold_expires_at = $3, stripe_session_id = NULL, payment_url = NULL
       WHERE id = $1 AND status = 'pending'
       RETURNING *`,
      [id, quote.totalCents, hold],
    );
    if (!updated[0]) throw new HttpError("This request changed. Refresh and try again.", 409);
    return { booking: mapBooking(updated[0]), created: true };
  });

  const paymentUrl = await ensurePaymentLink(result.booking);
  if (result.created) {
    try {
      await sendApprovedEmail({ ...result.booking, amountCents: result.booking.amountCents, paymentUrl });
    } catch (error) {
      console.error("Approval email failed", error);
    }
  }
  return { booking: { ...result.booking, paymentUrl }, paymentUrl };
}

export async function declineBooking(id: string) {
  const db = await getDatabase();
  const booking = await db.transaction(async (query) => {
    await query(`SELECT pg_advisory_xact_lock(482910)`);
    const rows = await query(`SELECT * FROM booking_requests WHERE id = $1`, [id]);
    const existing = rows[0] ? mapBooking(rows[0]) : null;
    if (!existing) throw new HttpError("Request not found.", 404);
    if (existing.status === "paid") throw new HttpError("This stay is already paid.", 409);
    if (existing.status === "declined") return existing;
    const updated = await query(
      `UPDATE booking_requests
       SET status = 'declined', payment_url = NULL
       WHERE id = $1 AND status IN ('pending', 'approved')
       RETURNING *`,
      [id],
    );
    if (!updated[0]) throw new HttpError("This request is closed.", 409);
    return { previous: existing, booking: mapBooking(updated[0]) };
  });

  if ("previous" in booking) {
    await expireStripeSession(booking.previous.stripeSessionId);
    try {
      await sendDeclinedEmail({
        email: booking.booking.email,
        checkIn: booking.booking.checkIn,
        checkOut: booking.booking.checkOut,
        guests: booking.booking.guests,
        hadHold: booking.previous.status === "approved",
      });
    } catch (error) {
      console.error("Decline email failed", error);
    }
    return booking.booking;
  }
  return booking;
}

async function expireStripeSession(sessionId: string | null) {
  if (!sessionId) return;
  const stripe = getStripe();
  if (!stripe) return;
  try {
    await stripe.checkout.sessions.expire(sessionId);
  } catch (error) {
    console.error("Stripe session expire failed", error);
  }
}

export async function ensurePaymentLink(booking: Booking) {
  const fresh = (await getBooking(booking.id)) ?? booking;
  if (fresh.status === "paid") throw new HttpError("This stay is already paid.", 409);
  if (fresh.status !== "approved") throw new HttpError("This request is not awaiting payment.", 409);
  if (!fresh.holdExpiresAt || fresh.holdExpiresAt <= nowIso()) {
    throw new HttpError("The hold on these nights has expired.", 409);
  }
  const stripe = getStripe();
  if (!stripe) {
    if (fresh.paymentUrl) return fresh.paymentUrl;
    const url = `${siteUrl()}/booking/pay/${fresh.id}?token=${encodeURIComponent(signToken({ id: fresh.id, action: "pay", exp: Date.parse(fresh.holdExpiresAt) }))}`;
    await savePayment(fresh.id, null, url);
    return url;
  }
  if (fresh.stripeSessionId) {
    const session = await stripe.checkout.sessions.retrieve(fresh.stripeSessionId);
    if (session.status === "open" && session.url) return session.url;
    if (session.payment_status === "paid") {
      await markPaid(fresh.id);
      throw new HttpError("This stay is already paid.", 409);
    }
  }
  const holdMs = Date.parse(fresh.holdExpiresAt);
  const latest = Date.now() + 23 * 60 * 60 * 1000;
  const expiresAt = Math.floor(Math.min(holdMs, latest) / 1000);
  if (expiresAt < Math.floor(Date.now() / 1000) + 30 * 60) {
    throw new HttpError("The hold is almost over. Ask the guest to request the dates again.", 409);
  }
  const pontoonDays =
    fresh.pontoonDays > 0
      ? fresh.pontoonDays
      : fresh.pontoonCents > 0
        ? pontoonDayLimit(nightsBetween(fresh.checkIn, fresh.checkOut))
        : 0;
  const quote = quoteStay(fresh.checkIn, fresh.checkOut, pontoonDays);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: fresh.email,
    expires_at: expiresAt,
    success_url: `${siteUrl()}/?session_id={CHECKOUT_SESSION_ID}#booking`,
    cancel_url: `${siteUrl()}/booking/cancelled`,
    metadata: { bookingId: fresh.id },
    line_items: checkoutLineItems(fresh, quote),
  });
  if (!session.url) throw new HttpError("Stripe did not return a payment link.", 502);
  await savePayment(fresh.id, session.id, session.url);
  return session.url;
}

function checkoutLineItems(booking: Booking, quote: ReturnType<typeof quoteStay>) {
  const rows: { name: string; description?: string; amount: number }[] = [
    {
      name: `The Loony'Bin · ${booking.checkIn} to ${booking.checkOut}`,
      description: `${quote.nights} nights`,
      amount: quote.nightlyCents * quote.nights,
    },
    { name: "Cleaning", amount: quote.cleaningCents },
    { name: "Lodging tax", amount: quote.taxCents },
  ];
  if (quote.pontoonCents > 0) {
    rows.push({ name: `Pontoon · ${quote.pontoonDays} ${quote.pontoonDays === 1 ? "day" : "days"}`, amount: quote.pontoonCents });
    rows.push({ name: "Sales tax", amount: quote.pontoonTaxCents });
  }
  const sum = rows.reduce((total, row) => total + row.amount, 0);
  const charged = booking.amountCents ?? sum;
  const source = sum === charged ? rows : [{ name: `The Loony'Bin · ${booking.checkIn} to ${booking.checkOut}`, description: `${quote.nights} nights`, amount: charged }];
  return source
    .filter((row) => row.amount > 0)
    .map((row) => ({
      quantity: 1,
      price_data: {
        currency: "usd" as const,
        unit_amount: row.amount,
        product_data: {
          name: row.name,
          ...(row.description ? { description: row.description } : {}),
        },
      },
    }));
}

async function savePayment(id: string, sessionId: string | null, url: string) {
  const db = await getDatabase();
  await db.query(`UPDATE booking_requests SET stripe_session_id = $2, payment_url = $3 WHERE id = $1 AND status = 'approved'`, [
    id,
    sessionId,
    url,
  ]);
}

export async function resendPaymentEmail(id: string) {
  const booking = await getBooking(id);
  if (!booking) throw new HttpError("Request not found.", 404);
  const paymentUrl = await ensurePaymentLink(booking);
  await sendApprovedEmail({ ...booking, paymentUrl });
  return paymentUrl;
}

export async function startHostTestCharge(email: string) {
  const to = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 200) {
    throw new HttpError("Add a valid email for the test confirmation.");
  }
  const stripe = getStripe();
  if (!stripe) throw new HttpError("Card payments aren't available yet.", 503);
  const checkIn = addIsoDays(todayInCabinTz(), 30);
  const checkOut = addIsoDays(checkIn, 2);
  const hold = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const id = crypto.randomUUID();
  const db = await getDatabase();
  await db.query(
    `INSERT INTO booking_requests
      (id, check_in, check_out, guests, guest_name, email, phone, address_line, city, region, postal_code, license_plate, message, status, amount_cents, pontoon_cents, pontoon_days, pontoon_terms_accepted_at, hold_expires_at, created_at)
     VALUES ($1,$2,$3,0,$4,$5,'','','','','','',$6,'approved',200,0,0,NULL,$7,$8)`,
    [id, checkIn, checkOut, "Test booking", to, HOST_TEST_MESSAGE, hold, nowIso()],
  );
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: to,
      expires_at: Math.floor(Date.parse(hold) / 1000),
      success_url: `${siteUrl()}/host`,
      cancel_url: `${siteUrl()}/host`,
      metadata: { bookingId: id },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 200,
            product_data: {
              name: "Test charge · The Loony'Bin",
              description: "Not a real stay.",
            },
          },
        },
      ],
    });
    if (!session.url) throw new HttpError("Stripe did not return a payment link.", 502);
    await savePayment(id, session.id, session.url);
    return { url: session.url };
  } catch (error) {
    await db.query(`DELETE FROM booking_requests WHERE id = $1 AND status = 'approved' AND message = $2`, [id, HOST_TEST_MESSAGE]);
    if (error instanceof HttpError) throw error;
    console.error("Test charge failed", error);
    throw new HttpError("The test charge didn't open.", 502);
  }
}

export async function markPaid(id: string) {
  const db = await getDatabase();
  const rows = await db.query(
    `UPDATE booking_requests
     SET status = 'paid'
     WHERE id = $1 AND status = 'approved'
     RETURNING *`,
    [id],
  );
  if (!rows[0]) {
    const existing = await getBooking(id);
    if (existing?.status === "paid") return existing;
    throw new HttpError("This stay can't be marked paid.", 409);
  }
  return mapBooking(rows[0]);
}

export async function sendPaidConfirmation(id: string) {
  const db = await getDatabase();
  const rows = await db.query(
    `UPDATE booking_requests
     SET receipt_sent = 1
     WHERE id = $1 AND status = 'paid' AND receipt_sent = 0
     RETURNING *`,
    [id],
  );
  if (!rows[0]) {
    const existing = await getBooking(id);
    return existing?.status === "paid";
  }
  try {
    const sent = await sendPaidEmails(mapBooking(rows[0]));
    if (!sent) {
      await db.query(`UPDATE booking_requests SET receipt_sent = 0 WHERE id = $1`, [id]);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Paid email failed", error);
    await db.query(`UPDATE booking_requests SET receipt_sent = 0 WHERE id = $1`, [id]);
    return false;
  }
}

export async function completeDevPayment(id: string) {
  if (process.env.STRIPE_SECRET_KEY) throw new HttpError("Payments go through Stripe.", 400);
  const booking = await getBooking(id);
  if (!booking || booking.status !== "approved") throw new HttpError("This link is no longer payable.", 409);
  if (!booking.holdExpiresAt || booking.holdExpiresAt <= nowIso()) {
    throw new HttpError("The hold on these nights has expired.", 409);
  }
  const paid = await markPaid(id);
  await sendPaidConfirmation(id);
  return paid;
}

export async function bookedNights(from: string, to: string) {
  if (!isIsoDate(from) || !isIsoDate(to) || from >= to) throw new HttpError("That date window is not valid.");
  const db = await getDatabase();
  await expireHolds(db.query.bind(db));
  const stays = await db.query(
    `SELECT check_in, check_out FROM booking_requests
     WHERE message <> '${HOST_TEST_MESSAGE}'
       AND (status = 'paid' OR (status = 'approved' AND hold_expires_at > $1))
       AND check_in < $3 AND check_out > $2`,
    [nowIso(), from, to],
  );
  const blocks = await db.query(
    `SELECT start_date, end_date FROM date_blocks WHERE start_date < $2 AND end_date > $1`,
    [from, to],
  );
  const external = await airbnbRanges();
  const nights = new Set<string>();
  const add = (start: string, end: string) => {
    for (const night of eachNight(start > from ? start : from, end < to ? end : to)) nights.add(night);
  };
  for (const row of stays) add(String(row.check_in), String(row.check_out));
  for (const row of blocks) add(String(row.start_date), String(row.end_date));
  for (const range of external) add(range.start, range.end);
  return [...nights].sort();
}

export async function calendarFeed() {
  const db = await getDatabase();
  await expireHolds(db.query.bind(db));
  const stays = await db.query(`SELECT id, check_in, check_out FROM booking_requests WHERE status = 'paid' AND message <> '${HOST_TEST_MESSAGE}'`);
  const blocks = await db.query(`SELECT id, start_date, end_date, reason FROM date_blocks`);
  return buildIcs([
    ...stays.map((row) => ({
      id: String(row.id),
      start: String(row.check_in),
      end: String(row.check_out),
      summary: "Booked",
    })),
    ...blocks.map((row) => ({
      id: String(row.id),
      start: String(row.start_date),
      end: String(row.end_date),
      summary: String(row.reason || "Blocked"),
    })),
  ]);
}

export async function sendDueCheckInReminders() {
  const db = await getDatabase();
  const tomorrow = addIsoDays(todayInCabinTz(), 1);
  const due = await db.query(
    `SELECT * FROM booking_requests WHERE status = 'paid' AND message <> '${HOST_TEST_MESSAGE}' AND check_in <= $1 AND reminder_sent = 0`,
    [tomorrow],
  );
  let sent = 0;
  let failed = 0;
  for (const row of due) {
    const booking = mapBooking(row);
    if (!booking.email) {
      console.error(`Check-in reminder skipped for ${booking.id}: no guest email`);
      failed += 1;
      continue;
    }
    try {
      const delivered = await sendCheckInReminder(booking);
      if (!delivered) {
        console.error(`Check-in reminder failed for ${booking.id}`);
        failed += 1;
        continue;
      }
      await db.query(`UPDATE booking_requests SET reminder_sent = 1 WHERE id = $1 AND reminder_sent = 0`, [booking.id]);
      sent += 1;
    } catch (error) {
      console.error(`Check-in reminder failed for ${booking.id}`, error);
      failed += 1;
    }
  }
  return { tomorrow, considered: due.length, sent, failed };
}

export async function getOverview() {
  const db = await getDatabase();
  await expireHolds(db.query.bind(db));
  const requests = await db.query(`SELECT * FROM booking_requests ORDER BY created_at DESC`);
  const blocks = await db.query(`SELECT * FROM date_blocks ORDER BY start_date`);
  return {
    requests: requests.map(mapBooking),
    blocks: blocks.map(mapBlock),
    pricingPlaceholder: cabin.pricing.placeholder,
  };
}

export async function addBlock(firstNight: string, lastNight: string, reason: string) {
  if (!isIsoDate(firstNight) || !isIsoDate(lastNight)) throw new HttpError("Choose the first and last night.");
  if (lastNight < firstNight) throw new HttpError("The last night has to be on or after the first night.");
  const end = addIsoDays(lastNight, 1);
  const note = reason.trim().slice(0, 200);
  const db = await getDatabase();
  return db.transaction(async (query) => {
    await query(`SELECT pg_advisory_xact_lock(482910)`);
    await expireHolds(query);
    if (await localConflict(query, firstNight, end)) {
      throw new HttpError("Those nights include a paid stay or an open hold.", 409);
    }
    const rows = await query(
      `INSERT INTO date_blocks (id, start_date, end_date, reason, created_at) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [crypto.randomUUID(), firstNight, end, note, nowIso()],
    );
    return mapBlock(rows[0]);
  });
}

export async function deletePaidBooking(id: string) {
  const db = await getDatabase();
  const rows = await db.query(`SELECT * FROM booking_requests WHERE id = $1`, [id]);
  if (!rows[0]) throw new HttpError("That booking was not found.", 404);
  const booking = mapBooking(rows[0]);
  if (booking.status !== "paid") throw new HttpError("Only a booked stay can be removed.", 409);

  const refund = await refundableStripeCents(booking);
  let refundedCents = 0;
  let note = `Removed. No refund was possible. ${refund.reason}`;
  if (refund.cents > 0) {
    await refundStripeDifference(booking, refund.cents, "delete");
    refundedCents = refund.cents;
    note = `Removed. Refunded the full remaining payment, ${formatRefund(refundedCents)}, through Stripe.`;
  }

  const removed = await db.query(`DELETE FROM booking_requests WHERE id = $1 AND status = 'paid' RETURNING id`, [id]);
  if (!removed[0]) throw new HttpError("That booking was not found.", 404);
  return { refundedCents, note };
}

export async function removeBlock(id: string) {
  const db = await getDatabase();
  await db.query(`DELETE FROM date_blocks WHERE id = $1`, [id]);
}

export async function editPaidBooking(id: string, input: { checkIn: string; checkOut: string; pontoonDays: number }) {
  const checkIn = String(input.checkIn ?? "");
  const checkOut = String(input.checkOut ?? "");
  const pontoonDays = Number(input.pontoonDays);
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) throw new HttpError("Choose check-in and check-out dates.");
  if (!Number.isInteger(pontoonDays) || pontoonDays < 0) throw new HttpError("Choose how many days you want the pontoon.");
  const quote = quotedStay(checkIn, checkOut, pontoonDays);
  const db = await getDatabase();

  const current = await loadPaidForEdit(db, id, checkIn, checkOut);
  const paidCents = current.amountCents;
  const refundCents = paidCents != null && quote.totalCents < paidCents ? paidCents - quote.totalCents : 0;
  if (refundCents > 0) {
    await refundStripeDifference(current, refundCents, `${checkIn}-${checkOut}-${quote.pontoonDays}`);
  }

  let saved: Booking;
  try {
    saved = await db.transaction(async (query) => {
      await assertPaidEdit(query, id, checkIn, checkOut);
      const updated = await query(
        `UPDATE booking_requests
         SET check_in = $2, check_out = $3, amount_cents = $4, pontoon_cents = $5, pontoon_days = $6
         WHERE id = $1 AND status = 'paid'
         RETURNING *`,
        [id, checkIn, checkOut, quote.totalCents, quote.pontoonCents, quote.pontoonDays],
      );
      if (!updated[0]) throw new HttpError("Only a booked stay can be edited.", 409);
      return mapBooking(updated[0]);
    });
  } catch (error) {
    if (refundCents > 0) {
      console.error("Booking edit refunded but the save failed", error);
      throw new HttpError("Stripe refunded the difference, but the stay was not saved. Save the same dates again.", 502);
    }
    throw error;
  }

  const uncollectedCents = paidCents != null && quote.totalCents > paidCents ? quote.totalCents - paidCents : 0;
  const note =
    refundCents > 0
      ? refundCents === paidCents
        ? `Saved. Refunded the full payment, ${formatRefund(refundCents)}, through Stripe.`
        : `Saved. Refunded ${formatRefund(refundCents)} through Stripe.`
      : uncollectedCents > 0
        ? `Saved. The new total is ${formatRefund(uncollectedCents)} more, and the guest was not charged.`
        : "Saved.";
  return { booking: saved, refundedCents: refundCents, note };
}

async function loadPaidForEdit(db: Database, id: string, checkIn: string, checkOut: string) {
  return db.transaction(async (query) => assertPaidEdit(query, id, checkIn, checkOut));
}

async function assertPaidEdit(query: Query, id: string, checkIn: string, checkOut: string) {
  await query(`SELECT pg_advisory_xact_lock(482910)`);
  await expireHolds(query);
  const rows = await query(`SELECT * FROM booking_requests WHERE id = $1`, [id]);
  if (!rows[0]) throw new HttpError("That booking was not found.", 404);
  const booking = mapBooking(rows[0]);
  if (booking.status !== "paid") throw new HttpError("Only a booked stay can be edited.", 409);
  if ((await localConflict(query, checkIn, checkOut, id)) || (await outsideConflict(checkIn, checkOut))) {
    throw new HttpError("Those nights are already taken.", 409);
  }
  return booking;
}

function quotedStay(checkIn: string, checkOut: string, pontoonDays: number) {
  try {
    return quoteStay(checkIn, checkOut, pontoonDays);
  } catch (error) {
    throw new HttpError(error instanceof Error ? error.message : "Those dates don't work.");
  }
}

function formatRefund(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function stripeModesDisagree(sessionId: string) {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const liveKey = key.startsWith("sk_live_");
  const testKey = key.startsWith("sk_test_");
  return (liveKey && sessionId.startsWith("cs_test_")) || (testKey && sessionId.startsWith("cs_live_"));
}

function stripePaymentMissing(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "resource_missing";
}

async function refundableStripeCents(booking: Booking) {
  const stripe = getStripe();
  if (!stripe) return { cents: 0, reason: "Card refunds aren't available." };
  if (!booking.stripeSessionId) return { cents: 0, reason: "This stay has no Stripe payment." };
  if (stripeModesDisagree(booking.stripeSessionId)) {
    return { cents: 0, reason: "That payment was made in Stripe test mode, so the live account can't refund it." };
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(booking.stripeSessionId);
    const intent = session.payment_intent;
    const paymentIntentId = typeof intent === "string" ? intent : intent?.id ?? "";
    if (!paymentIntentId || session.payment_status !== "paid") {
      return { cents: 0, reason: "This stay has no Stripe payment." };
    }
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
    const charge = paymentIntent.latest_charge;
    const left = charge && typeof charge !== "string" ? charge.amount - charge.amount_refunded : paymentIntent.amount_received;
    if (left <= 0) return { cents: 0, reason: "Stripe has nothing left to refund." };
    return { cents: left, reason: "" };
  } catch (error) {
    if (stripePaymentMissing(error)) {
      return { cents: 0, reason: "Stripe doesn't have that payment, so it can't be refunded from here." };
    }
    console.error("Stripe refund lookup failed", error);
    throw new HttpError(error instanceof Error ? error.message : "Stripe couldn't look up the payment.", 502);
  }
}

async function refundStripeDifference(booking: Booking, amount: number, changeKey: string) {
  const stripe = getStripe();
  if (!stripe) throw new HttpError("Card refunds aren't available.", 503);
  if (!booking.stripeSessionId) throw new HttpError("This stay has no Stripe payment to refund.", 409);
  const session = await stripe.checkout.sessions.retrieve(booking.stripeSessionId);
  const intent = session.payment_intent;
  const paymentIntent = typeof intent === "string" ? intent : intent?.id ?? "";
  if (!paymentIntent || session.payment_status !== "paid") {
    throw new HttpError("This stay has no Stripe payment to refund.", 409);
  }
  try {
    await stripe.refunds.create(
      { payment_intent: paymentIntent, amount },
      { idempotencyKey: `booking-edit-${booking.id}-${changeKey}-${amount}` },
    );
  } catch (error) {
    console.error("Stripe refund failed", error);
    throw new HttpError(error instanceof Error ? error.message : "Stripe couldn't refund the difference.", 502);
  }
}

export function clearStripeSession(bookingId: string, sessionId: string) {
  return getDatabase().then((db) =>
    db.query(
      `UPDATE booking_requests
       SET status = 'expired', stripe_session_id = NULL, payment_url = NULL
       WHERE id = $1 AND stripe_session_id = $2 AND status = 'approved'`,
      [bookingId, sessionId],
    ),
  );
}

export type { DateRange };
