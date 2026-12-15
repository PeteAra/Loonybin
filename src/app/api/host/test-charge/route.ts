import { isHost } from "@/lib/auth";
import { startHostTestCharge } from "@/lib/bookings";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!(await isHost())) return json({ error: "Sign in required." }, 401);
    const body = (await request.json()) as { email?: string };
    const result = await startHostTestCharge(String(body.email ?? ""));
    return json(result);
  } catch (error) {
    return fail(error);
  }
}
