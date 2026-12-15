import { isHost } from "@/lib/auth";
import { deletePaidBooking, editPaidBooking } from "@/lib/bookings";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isHost())) return json({ error: "Sign in required." }, 401);
    const { id } = await context.params;
    const body = (await request.json()) as { checkIn?: string; checkOut?: string; pontoonDays?: number };
    const result = await editPaidBooking(id, {
      checkIn: String(body.checkIn ?? ""),
      checkOut: String(body.checkOut ?? ""),
      pontoonDays: Number(body.pontoonDays),
    });
    return json(result);
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isHost())) return json({ error: "Sign in required." }, 401);
    const { id } = await context.params;
    return json(await deletePaidBooking(id));
  } catch (error) {
    return fail(error);
  }
}
