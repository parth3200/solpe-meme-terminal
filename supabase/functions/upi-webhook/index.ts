// Supabase Edge Function (Deno) for direct Razorpay / UPI Webhook ingestion
// Deploy with: supabase functions deploy upi-webhook --no-verify-jwt

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();

async function verifyRazorpaySignature(
  rawBody: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (expectedHex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!secret || !supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Missing Edge Function secrets" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  const isValid = await verifyRazorpaySignature(rawBody, signature, secret);
  if (!isValid) {
    return new Response(JSON.stringify({ error: "Invalid webhook signature" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const event = JSON.parse(rawBody);
  const paymentEntity = event?.payload?.payment?.entity;
  if (event?.event !== "payment.captured" || !paymentEntity) {
    return new Response(JSON.stringify({ received: true, ignored: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const userId = paymentEntity?.notes?.user_id as string | undefined;
  const amountInr = Number(paymentEntity.amount ?? 0) / 100;
  const paymentId = String(paymentEntity.id ?? "");
  const gatewayRefId = String(paymentEntity.order_id || paymentId);

  if (!userId || !gatewayRefId || !paymentId || amountInr <= 0) {
    return new Response(JSON.stringify({ error: "Malformed payment payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const { data, error } = await supabase.rpc("credit_upi_deposit", {
    p_user_id: userId,
    p_amount_inr: amountInr,
    p_gateway_ref_id: gatewayRefId,
    p_metadata: {
      paymentId,
      method: paymentEntity.method ?? "upi",
      vpa: paymentEntity.vpa ?? null,
      event_id: event.event,
    },
  });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true, ledger: data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
