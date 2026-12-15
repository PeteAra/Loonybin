import { sendDueCheckInReminders } from "@/lib/bookings";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) return json({ error: "Unauthorized." }, 401);
  try {
    const result = await sendDueCheckInReminders();
    if (result.failed > 0) return json(result, 500);
    return json(result);
  } catch (error) {
    return fail(error);
  }
}
