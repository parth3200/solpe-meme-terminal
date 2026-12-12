import crypto from "node:crypto";
import { isRazorpayConfigured, serverEnv } from "./env";

export interface CreateUpiOrderInput {
  userId: string;
  amountInr: number;
  upiApp?: "gpay" | "phonepe" | "paytm" | "any";
}

export interface UpiOrderResponse {
  orderId: string;
  gatewayRefId: string;
  amountInr: number;
  amountPaise: number;
  currency: "INR";
  upiUri: string;
  intentUrls: {
    gpay: string;
    phonepe: string;
    paytm: string;
    generic: string;
  };
  mode: "live" | "sandbox";
  expiresAt: string;
}

export function buildUpiIntentUrls(params: {
  vpa: string;
  merchantName: string;
  amountInr: number;
  transactionRef: string;
  note: string;
}): UpiOrderResponse["intentUrls"] {
  const query = new URLSearchParams({
    pa: params.vpa,
    pn: params.merchantName,
    tr: params.transactionRef,
    tn: params.note,
    am: params.amountInr.toFixed(2),
    cu: "INR",
  }).toString();

  return {
    generic: `upi://pay?${query}`,
    gpay: `tez://upi/pay?${query}`,
    phonepe: `phonepe://pay?${query}`,
    paytm: `paytmmp://pay?${query}`,
  };
}

export async function createUpiDepositOrder(
  input: CreateUpiOrderInput
): Promise<UpiOrderResponse> {
  if (!Number.isFinite(input.amountInr) || input.amountInr <= 0) {
    throw new Error("Deposit amount must be a positive finite INR value");
  }
  const amountPaise = Math.round(input.amountInr * 100);
  const receipt = `solpe_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

  let orderId = `order_sbx_${crypto.randomBytes(6).toString("hex")}`;
  let mode: "live" | "sandbox" = "sandbox";

  if (isRazorpayConfigured()) {
    const auth = Buffer.from(
      `${serverEnv.razorpayKeyId}:${serverEnv.razorpayKeySecret}`
    ).toString("base64");

    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt,
        notes: {
          user_id: input.userId,
          channel: input.upiApp ?? "upi_qr",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Razorpay order creation failed (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as { id: string };
    orderId = data.id;
    mode = "live";
  }

  const intentUrls = buildUpiIntentUrls({
    vpa: serverEnv.merchantUpiVpa,
    merchantName: serverEnv.merchantName,
    amountInr: amountPaise / 100,
    transactionRef: orderId,
    note: `SolPe INR Wallet Topup (${orderId})`,
  });

  return {
    orderId,
    gatewayRefId: orderId,
    amountInr: amountPaise / 100,
    amountPaise,
    currency: "INR",
    upiUri: intentUrls.generic,
    intentUrls,
    mode,
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  };
}

export function signWebhookPayload(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret = serverEnv.razorpayWebhookSecret
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = signWebhookPayload(rawBody, secret);

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader.trim(), "utf8");
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}
