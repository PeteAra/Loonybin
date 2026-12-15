"use client";

import { useEffect, useState } from "react";
import { BrandLink } from "@/components/LoonMark";
import { cabin } from "@/content/cabin";
import { HOST_TEST_MESSAGE, type Booking, type DateBlock } from "@/lib/booking-types";
import { addIsoDays, formatLong, formatTimestamp, nightsBetween } from "@/lib/dates";
import { formatMoney, pontoonDayLimit, quoteStay } from "@/lib/pricing";

type Overview = {
  requests: Booking[];
  blocks: DateBlock[];
  pricingPlaceholder: boolean;
};

export function HostDashboard({ initial }: { initial: Overview }) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [editing, setEditing] = useState<Booking | null>(null);

  async function refresh() {
    const response = await fetch("/api/host/overview");
    const body = (await response.json()) as Overview & { error?: string };
    if (!response.ok) throw new Error(body.error || "Couldn't refresh.");
    setData(body);
  }

  async function act(path: string, id: string) {
    setPendingId(id);
    setError("");
    try {
      const response = await fetch(path, { method: "POST" });
      const body = (await response.json()) as { error?: string; paymentUrl?: string };
      if (!response.ok) throw new Error(body.error || "That didn't work.");
      if (body.paymentUrl) await navigator.clipboard.writeText(body.paymentUrl).catch(() => undefined);
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work.");
    } finally {
      setPendingId("");
    }
  }

  async function addBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    const response = await fetch("/api/host/blocks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        firstNight: form.get("firstNight"),
        lastNight: form.get("lastNight"),
        reason: form.get("reason"),
      }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(body.error || "Couldn't block those nights.");
      return;
    }
    event.currentTarget.reset();
    await refresh();
  }

  async function startTestCharge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setNotice("");
    const response = await fetch("/api/host/test-charge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: form.get("email") }),
    });
    const body = (await response.json()) as { error?: string; url?: string };
    if (!response.ok || !body.url) {
      setError(body.error || "The test charge didn't open.");
      return;
    }
    window.location.assign(body.url);
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <div className="flex items-center justify-between gap-4">
        <BrandLink />
        <button
          type="button"
          className="text-sm underline"
          onClick={() => {
            void fetch("/api/host/logout", { method: "POST" }).then(() => {
              window.location.href = "/host";
            });
          }}
        >
          Sign out
        </button>
      </div>
      <h1 className="mt-8 font-serif text-5xl">Requests</h1>
      {data.pricingPlaceholder ? (
        <p className="mt-3 max-w-2xl text-sm text-bark/70">Amounts use the sample nightly rate, cleaning fee, and tax until you replace them in the content file.</p>
      ) : null}
      {error ? <p className="mt-4 text-sm text-amber-deep">{error}</p> : null}
      {notice ? <p className="mt-4 text-sm text-bark/70">{notice}</p> : null}

      <div className="mt-8 space-y-4">
        {data.requests.length === 0 ? <p className="text-bark/70">No requests yet.</p> : null}
        {data.requests.map((request) => (
          <article key={request.id} className="border border-bark/10 bg-paper p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-2xl">{request.name}</h2>
              <span className="text-xs uppercase tracking-[0.16em] text-moss">{label(request.status)}</span>
            </div>
            <p className="mt-1 text-sm">
              {formatLong(request.checkIn)} to {formatLong(request.checkOut)} · party of {request.guests}
              {request.amountCents != null ? ` · ${formatMoney(request.amountCents)}` : ""}
            </p>
            <p className="text-sm text-bark/70">{request.email} · {request.phone}</p>
            {request.addressLine ? (
              <p className="text-sm text-bark/70">
                {request.addressLine}, {request.city}, {request.region} {request.postalCode}
                {request.licensePlate ? ` · Plate ${request.licensePlate}` : ""}
              </p>
            ) : null}
            {request.message === HOST_TEST_MESSAGE ? (
              <p className="mt-2 text-sm text-amber-deep">Test charge. Not a real stay.</p>
            ) : request.message ? (
              <p className="mt-2 text-sm">{request.message}</p>
            ) : null}
            {request.holdExpiresAt && request.status === "approved" ? (
              <p className="mt-2 text-sm text-bark/70">Hold until {formatTimestamp(request.holdExpiresAt)}</p>
            ) : null}
            {request.paymentUrl ? (
              <p className="mt-2 break-all text-sm">
                <a className="underline" href={request.paymentUrl}>{request.paymentUrl}</a>
              </p>
            ) : null}
            {request.status === "pending" || request.status === "approved" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {request.status === "pending" ? (
                  <button type="button" className="rounded-full bg-green px-4 py-2 text-sm text-cream" disabled={pendingId === request.id} onClick={() => void act(`/api/host/requests/${request.id}/approve`, request.id)}>
                    Approve
                  </button>
                ) : null}
                {request.status === "approved" ? (
                  <button type="button" className="rounded-full border border-bark/20 px-4 py-2 text-sm" disabled={pendingId === request.id} onClick={() => void act(`/api/host/requests/${request.id}/payment-link`, request.id)}>
                    Email the payment link
                  </button>
                ) : null}
                <button type="button" className="rounded-full border border-bark/20 px-4 py-2 text-sm" disabled={pendingId === request.id} onClick={() => void act(`/api/host/requests/${request.id}/decline`, request.id)}>
                  Decline
                </button>
              </div>
            ) : null}
            {request.status === "paid" ? (
              <div className="mt-3 flex justify-end">
                <button type="button" className="rounded-full bg-green-hover px-4 py-2 text-sm text-cream transition-colors duration-200 hover:bg-black" onClick={() => { setError(""); setNotice(""); setEditing(request); }}>
                  Edit
                </button>
              </div>
            ) : null}
          </article>
        ))}
      </div>

      <section className="mt-14 border border-amber-deep/40 bg-paper p-4">
        <h2 className="font-serif text-3xl">Test charge</h2>
        <p className="mt-2 max-w-2xl text-sm text-bark/70">Charges $2 on Stripe and is labeled Test booking. It does not block the calendar. After the card goes through, the guest confirmation and the host notification both send, the same as a real booking.</p>
        <form onSubmit={startTestCharge} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">Confirmation email
            <input name="email" type="email" required autoComplete="email" className="mt-1 block w-64 border border-bark/15 bg-paper px-3 py-2" />
          </label>
          <button type="submit" className="rounded-full bg-green-hover px-4 py-2 text-sm text-cream transition-colors duration-200 hover:bg-black">Charge $2</button>
        </form>
      </section>

      <h2 className="mt-14 font-serif text-4xl">Blocked nights</h2>
      <form onSubmit={addBlock} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
        <label className="text-sm">First night<input name="firstNight" type="date" required className="mt-1 w-full border border-bark/15 bg-paper px-3 py-2" /></label>
        <label className="text-sm">Last night<input name="lastNight" type="date" required className="mt-1 w-full border border-bark/15 bg-paper px-3 py-2" /></label>
        <label className="text-sm">Reason<input name="reason" className="mt-1 w-full border border-bark/15 bg-paper px-3 py-2" /></label>
        <button type="submit" className="rounded-full bg-bark px-4 py-2 text-sm text-cream">Block</button>
      </form>
      <ul className="mt-4 space-y-2">
        {data.blocks.map((block) => (
          <li key={block.id} className="flex items-center justify-between gap-3 border border-bark/10 bg-paper px-3 py-2 text-sm">
            <span>
              {formatLong(block.startDate)} – {formatLong(addIsoDays(block.endDate, -1))}
              {block.reason ? ` · ${block.reason}` : ""}
            </span>
            <button type="button" className="underline" onClick={() => void fetch(`/api/host/blocks/${block.id}`, { method: "DELETE" }).then(() => refresh())}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-bark/60">
        Confirmed stays and blocks are at <a className="underline" href="/calendar.ics">/calendar.ics</a> for Airbnb to import.
      </p>
      {editing ? (
        <EditBooking
          booking={editing}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            setNotice(message);
            try {
              await refresh();
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Couldn't refresh.");
            }
          }}
        />
      ) : null}
    </main>
  );
}

function EditBooking({ booking, onClose, onSaved }: { booking: Booking; onClose: () => void; onSaved: (note: string) => Promise<void> }) {
  const [checkIn, setCheckIn] = useState(booking.checkIn);
  const [checkOut, setCheckOut] = useState(booking.checkOut);
  const [pontoon, setPontoon] = useState(booking.pontoonDays > 0);
  const [pontoonDays, setPontoonDays] = useState(booking.pontoonDays > 0 ? booking.pontoonDays : 1);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<0 | 1 | 2>(0);
  const [removing, setRemoving] = useState(false);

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

  const nights = nightsBetween(checkIn, checkOut);
  const dayLimit = nights > 0 ? pontoonDayLimit(nights) : 0;
  const days = pontoon ? Math.min(pontoonDays, dayLimit || pontoonDays) : 0;
  let quoteError = "";
  let quote: ReturnType<typeof quoteStay> | null = null;
  try {
    quote = quoteStay(checkIn, checkOut, pontoon ? days : 0);
  } catch (caught) {
    quoteError = caught instanceof Error ? caught.message : "Those dates don't work.";
  }
  const paidCents = booking.amountCents;
  const refundCents = quote && paidCents != null && quote.totalCents < paidCents ? paidCents - quote.totalCents : 0;
  const extraCents = quote && paidCents != null && quote.totalCents > paidCents ? quote.totalCents - paidCents : 0;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quote || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/host/requests/${booking.id}/edit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          checkIn,
          checkOut,
          pontoonDays: cabin.pontoon.enabled ? (pontoon ? days : 0) : booking.pontoonDays,
        }),
      });
      const body = (await response.json()) as { error?: string; note?: string };
      if (!response.ok) throw new Error(body.error || "That didn't work.");
      await onSaved(body.note || "Saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work.");
      setSaving(false);
    }
  }

  async function removeBooking() {
    if (confirmRemove !== 2 || removing || saving) return;
    setRemoving(true);
    setError("");
    try {
      const response = await fetch(`/api/host/requests/${booking.id}/edit`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string; note?: string };
      if (!response.ok) throw new Error(body.error || "That didn't work.");
      await onSaved(body.note || "Removed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work.");
      setRemoving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-bark/45" onClick={onClose} />
      <form onSubmit={onSubmit} role="dialog" aria-modal="true" aria-labelledby="edit-booking-title" className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-auto border border-bark/10 bg-paper p-5 text-bark">
        <div className="flex items-start justify-between gap-4">
          <h2 id="edit-booking-title" className="font-serif text-3xl">Edit {booking.name}</h2>
          <button type="button" aria-label="Close" className="grid size-10 place-items-center text-2xl leading-none" onClick={onClose}>×</button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Check-in
            <input type="date" required value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className="mt-1 w-full border border-bark/15 bg-cream px-3 py-2" />
          </label>
          <label className="text-sm">Check-out
            <input type="date" required value={checkOut} onChange={(event) => setCheckOut(event.target.value)} className="mt-1 w-full border border-bark/15 bg-cream px-3 py-2" />
          </label>
        </div>
        {cabin.pontoon.enabled ? (
          <div className="mt-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pontoon} onChange={(event) => setPontoon(event.target.checked)} />
              Pontoon rental
            </label>
            {pontoon && dayLimit > 0 ? (
              <label className="mt-3 block text-sm">Days
                <select value={Math.min(pontoonDays, dayLimit)} onChange={(event) => setPontoonDays(Number(event.target.value))} className="mt-1 w-full border border-bark/15 bg-cream px-3 py-2">
                  {Array.from({ length: dayLimit }, (_, index) => index + 1).map((day) => (
                    <option key={day} value={day}>{day} {day === 1 ? "day" : "days"}</option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        ) : null}
        {quote ? (
          <p className="mt-4 text-sm">
            New total {formatMoney(quote.totalCents)}
            {paidCents != null ? ` · paid ${formatMoney(paidCents)}` : ""}
            {refundCents > 0 ? ` · refund ${formatMoney(refundCents)}` : ""}
            {extraCents > 0 ? " · the guest is not charged the difference" : ""}
          </p>
        ) : null}
        {quoteError ? <p className="mt-4 text-sm text-amber-deep">{quoteError}</p> : null}
        {error ? <p className="mt-4 text-sm text-amber-deep">{error}</p> : null}
        <button type="submit" disabled={!quote || saving || removing || confirmRemove > 0} className="mt-5 w-full rounded-full bg-green-hover px-5 py-3 text-sm text-cream disabled:opacity-40">
          {saving ? "Saving…" : refundCents > 0 ? "Save and refund the difference" : "Save"}
        </button>
        {confirmRemove === 0 ? (
          <button type="button" disabled={saving || removing} className="mt-3 w-full rounded-full border border-bark/20 px-5 py-3 text-sm disabled:opacity-40" onClick={() => setConfirmRemove(1)}>
            Remove booking
          </button>
        ) : null}
        {confirmRemove === 1 ? (
          <div className="mt-4 border border-bark/10 bg-cream p-4">
            <p className="text-sm">Are you sure you want to remove this booking?</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="rounded-full border border-bark/20 px-4 py-2 text-sm" onClick={() => setConfirmRemove(2)}>Yes, continue</button>
              <button type="button" className="rounded-full border border-bark/20 px-4 py-2 text-sm" onClick={() => setConfirmRemove(0)}>Keep the booking</button>
            </div>
          </div>
        ) : null}
        {confirmRemove === 2 ? (
          <div className="mt-4 border border-bark/10 bg-cream p-4">
            <p className="text-sm">Permanently delete {booking.name}&apos;s booking? This cannot be undone. Stripe will be asked to refund whatever is still on the card.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={removing} className="rounded-full bg-green-hover px-4 py-2 text-sm text-cream disabled:opacity-40" onClick={() => void removeBooking()}>
                {removing ? "Removing…" : "Permanently delete"}
              </button>
              <button type="button" disabled={removing} className="rounded-full border border-bark/20 px-4 py-2 text-sm" onClick={() => setConfirmRemove(1)}>Go back</button>
            </div>
          </div>
        ) : null}
      </form>
    </div>
  );
}

function label(status: Booking["status"]) {
  if (status === "pending") return "Awaiting you";
  if (status === "approved") return "Hold, unpaid";
  if (status === "paid") return "Booked";
  if (status === "expired") return "Hold expired";
  return "Declined";
}
