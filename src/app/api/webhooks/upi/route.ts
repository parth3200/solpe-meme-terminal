import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  confirmUpiDeposit,
  getUserInrBalance,
  markUpiDepositFailed,
} from "@/lib/store";
import { verifyRazorpayWebhookSignature } from "@/lib/upi";

const webhookSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: z.string().min(3),
        order_id: z.string().optional(),
        amount: z.number().int().positive(),
        currency: z.string().default("INR"),
        method: z.string().optional(),
        vpa: z.string().optional(),
        notes: z
          .object({
            user_id: z.string().optional(),
          })
          .optional(),
      }),
    }),
  }),
});

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature" },
      { status: 401 }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = webhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Malformed webhook payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const entity = parsed.data.payload.payment.entity;
  const gatewayRefId = entity.order_id || entity.id;
  const amountInr = entity.amount / 100;

  if (parsed.data.event === "payment.failed") {
    const failedEntry = await markUpiDepositFailed({
      gatewayRefId,
      metadata: {
        paymentId: entity.id,
        method: entity.method ?? "upi",
      },
    });
    return NextResponse.json({
      received: true,
      failed: true,
      ledgerEntry: failedEntry,
    });
  }

  if (parsed.data.event !== "payment.captured") {
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    const { entry, idempotentReplay } = await confirmUpiDeposit({
      userId: entity.notes?.user_id,
      amountInr,
      gatewayRefId,
      metadata: {
        paymentId: entity.id,
        method: entity.method ?? "upi",
        vpa: entity.vpa ?? null,
      },
    });

    const newBalanceInr = await getUserInrBalance(entry.userId);
    return NextResponse.json({
      received: true,
      idempotentReplay,
      ledgerEntry: entry,
      newBalanceInr,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to settle UPI deposit";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
