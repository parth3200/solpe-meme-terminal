import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isRazorpayConfigured } from "@/lib/env";
import { confirmUpiDeposit, getUserInrBalance } from "@/lib/store";

const simulateSchema = z.object({
  orderId: z.string().min(4),
  userId: z.string().min(3),
  amountInr: z.number().finite().positive(),
  vpa: z.string().optional(),
});

export async function POST(req: NextRequest) {
  if (isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Simulation endpoint disabled when live Razorpay keys are active" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = simulateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid simulation request", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const { entry, idempotentReplay } = await confirmUpiDeposit({
      userId: parsed.data.userId,
      amountInr: parsed.data.amountInr,
      gatewayRefId: parsed.data.orderId,
      metadata: {
        method: "upi",
        vpa: parsed.data.vpa ?? "trader@okicici",
        simulated: true,
      },
    });
    const newBalanceInr = await getUserInrBalance(entry.userId);
    return NextResponse.json({
      confirmed: true,
      idempotentReplay,
      ledgerEntry: entry,
      newBalanceInr,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Simulation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
