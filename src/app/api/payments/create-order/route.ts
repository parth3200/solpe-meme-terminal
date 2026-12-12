import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  ensureUser,
  recordPendingUpiDeposit,
  recordUpiWithdrawal,
} from "@/lib/store";
import { createUpiDepositOrder } from "@/lib/upi";

const createOrderSchema = z.object({
  privyDid: z.string().min(3).max(128),
  walletAddress: z.string().min(32).max(64),
  action: z.enum(["deposit", "withdraw"]).default("deposit"),
  amountInr: z
    .number()
    .finite()
    .min(100, "Minimum UPI amount is ₹100")
    .max(500_000, "Maximum single UPI transaction is ₹5,00,000"),
  upiApp: z.enum(["gpay", "phonepe", "paytm", "any"]).optional(),
  upiVpa: z
    .string()
    .regex(/^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z]{2,32}$/, "Invalid UPI ID (e.g. name@okicici)")
    .optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`payments_create:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many payment requests. Please wait a minute." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const user = await ensureUser({
      privyDid: parsed.data.privyDid,
      walletAddress: parsed.data.walletAddress,
    });

    if (parsed.data.action === "withdraw") {
      if (!parsed.data.upiVpa) {
        return NextResponse.json(
          { error: "UPI ID (e.g. rahul@okhdfcbank) is required for withdrawal" },
          { status: 400 }
        );
      }
      const result = await recordUpiWithdrawal({
        userId: user.id,
        amountInr: parsed.data.amountInr,
        upiVpa: parsed.data.upiVpa,
      });

      return NextResponse.json({
        action: "withdraw",
        status: "confirmed",
        ledgerEntry: result.entry,
        newBalanceInr: result.newBalanceInr,
        message: `₹${parsed.data.amountInr.toLocaleString("en-IN")} sent via UPI IMPS to ${parsed.data.upiVpa}`,
      });
    }

    const order = await createUpiDepositOrder({
      userId: user.id,
      amountInr: parsed.data.amountInr,
      upiApp: parsed.data.upiApp,
    });

    const ledgerEntry = await recordPendingUpiDeposit({
      userId: user.id,
      amountInr: order.amountInr,
      gatewayRefId: order.gatewayRefId,
      metadata: {
        upiApp: parsed.data.upiApp ?? "any",
        mode: order.mode,
      },
    });

    return NextResponse.json({
      action: "deposit",
      order,
      ledgerEntry,
      userId: user.id,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create UPI order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
