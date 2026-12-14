import { startCheckout, validateRequest } from "@/lib/bookings";
import { clientIp, fail, json } from "@/lib/http";

export const runtime = "nodejs";

const hits = new Map<string, number[]>();

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((time) => now - time < 60 * 60 * 1000);
    if (recent.length >= 8) return json({ error: "Too many requests. Try again in a little while." }, 429);
    recent.push(now);
    hits.set(ip, recent);

    const body = (await request.json()) as Record<string, unknown>;
    const validated = validateRequest({
      checkIn: String(body.checkIn ?? ""),
      checkOut: String(body.checkOut ?? ""),
      guests: body.guests == null || body.guests === "" ? 0 : Number(body.guests),
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      phone: String(body.phone ?? ""),
      addressLine: String(body.addressLine ?? ""),
      city: String(body.city ?? ""),
      region: String(body.region ?? ""),
      postalCode: String(body.postalCode ?? ""),
      licensePlate: String(body.licensePlate ?? ""),
      message: String(body.message ?? ""),
    });
    const checkout = await startCheckout({
      ...validated,
      pontoon: body.pontoon === true,
      pontoonDays: Number(body.pontoonDays),
    });
    return json({ url: checkout.url });
  } catch (error) {
    return fail(error);
  }
}
