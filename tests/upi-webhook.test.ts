import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as webhookPost } from "@/app/api/webhooks/upi/route";
import {
  ensureUser,
  getUserInrBalance,
  recordPendingUpiDeposit,
  resetSandboxStoreForTests,
} from "@/lib/store";
import { signWebhookPayload, verifyRazorpayWebhookSignature } from "@/lib/upi";
import { serverEnv } from "@/lib/env";

describe("UPI Webhook Signature Verification & Idempotency", () => {
  beforeEach(() => {
    resetSandboxStoreForTests();
  });

  it("verifies valid HMAC-SHA256 signatures and rejects tampered payloads", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    const sig = signWebhookPayload(body, "test_secret");
    expect(verifyRazorpayWebhookSignature(body, sig, "test_secret")).toBe(true);
    expect(
      verifyRazorpayWebhookSignature(body + " ", sig, "test_secret")
    ).toBe(false);
    expect(verifyRazorpayWebhookSignature(body, "bad_sig", "test_secret")).toBe(
      false
    );
  });

  it("rejects webhook calls with invalid signatures (401)", async () => {
    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_001",
            order_id: "order_001",
            amount: 100000,
            currency: "INR",
          },
        },
      },
    });

    const req = new NextRequest("http://localhost:3000/api/webhooks/upi", {
      method: "POST",
      body: payload,
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": "forged_signature",
      },
    });

    const res = await webhookPost(req);
    expect(res.status).toBe(401);

    const missingSigReq = new NextRequest("http://localhost:3000/api/webhooks/upi", {
      method: "POST",
      body: payload,
      headers: {
        "content-type": "application/json",
      },
    });
    const missingSigRes = await webhookPost(missingSigReq);
    expect(missingSigRes.status).toBe(401);
  });

  it("ignores non-capture events (e.g. payment.authorized) without crediting balance", async () => {
    const user = await ensureUser({
      privyDid: "did:privy:test_ignored_evt",
      walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    });
    const initialBalance = await getUserInrBalance(user.id);

    const payload = JSON.stringify({
      event: "payment.authorized",
      payload: {
        payment: {
          entity: {
            id: "pay_auth_only_1",
            order_id: "order_auth_only_1",
            amount: 300000,
            currency: "INR",
            notes: { user_id: user.id },
          },
        },
      },
    });
    const sig = signWebhookPayload(payload, serverEnv.razorpayWebhookSecret);
    const res = await webhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/upi", {
        method: "POST",
        body: payload,
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": sig,
        },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ignored).toBe(true);
    expect(await getUserInrBalance(user.id)).toBe(initialBalance);
  });

  it("credits INR wallet once under concurrent duplicate webhook deliveries", async () => {
    const user = await ensureUser({
      privyDid: "did:privy:test_concurrent_upi",
      walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    });
    const initialBalance = await getUserInrBalance(user.id);

    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_concurrent_777",
            order_id: "order_concurrent_777",
            amount: 150000, // ₹1,500.00
            currency: "INR",
            method: "upi",
            notes: { user_id: user.id },
          },
        },
      },
    });
    const sig = signWebhookPayload(payload, serverEnv.razorpayWebhookSecret);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        webhookPost(
          new NextRequest("http://localhost:3000/api/webhooks/upi", {
            method: "POST",
            body: payload,
            headers: {
              "content-type": "application/json",
              "x-razorpay-signature": sig,
            },
          })
        )
      )
    );

    expect(results.every((r) => r.status === 200)).toBe(true);
    const payloads = await Promise.all(results.map((r) => r.json()));
    expect(payloads.filter((p) => p.idempotentReplay === false)).toHaveLength(1);
    expect(await getUserInrBalance(user.id)).toBe(initialBalance + 1500);
  });

  it("credits INR wallet once and prevents double-credit on webhook replay", async () => {
    const user = await ensureUser({
      privyDid: "did:privy:test_upi_user",
      walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    });
    const initialBalance = await getUserInrBalance(user.id);

    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_live_991",
            order_id: "order_live_991",
            amount: 250000, // ₹2,500.00
            currency: "INR",
            method: "upi",
            vpa: "user@okicici",
            notes: { user_id: user.id },
          },
        },
      },
    });

    const signature = signWebhookPayload(
      payload,
      serverEnv.razorpayWebhookSecret
    );

    const makeReq = () =>
      new NextRequest("http://localhost:3000/api/webhooks/upi", {
        method: "POST",
        body: payload,
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": signature,
        },
      });

    const firstRes = await webhookPost(makeReq());
    expect(firstRes.status).toBe(200);
    const firstJson = await firstRes.json();
    expect(firstJson.idempotentReplay).toBe(false);
    expect(firstJson.newBalanceInr).toBe(initialBalance + 2500);

    // Replay exact same webhook event
    const secondRes = await webhookPost(makeReq());
    expect(secondRes.status).toBe(200);
    const secondJson = await secondRes.json();
    expect(secondJson.idempotentReplay).toBe(true);
    expect(secondJson.newBalanceInr).toBe(initialBalance + 2500);

    // Replay same Razorpay payment_id without order_id
    const noOrderPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_live_991",
            amount: 250000,
            currency: "INR",
            method: "upi",
            notes: { user_id: user.id },
          },
        },
      },
    });
    const noOrderSig = signWebhookPayload(
      noOrderPayload,
      serverEnv.razorpayWebhookSecret
    );
    const thirdRes = await webhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/upi", {
        method: "POST",
        body: noOrderPayload,
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": noOrderSig,
        },
      })
    );
    expect(thirdRes.status).toBe(200);
    const thirdJson = await thirdRes.json();
    expect(thirdJson.idempotentReplay).toBe(true);
    expect(thirdJson.newBalanceInr).toBe(initialBalance + 2500);
  });

  it("rejects partial payment amount mismatches and marks payment.failed rows", async () => {
    const user = await ensureUser({
      privyDid: "did:privy:test_partial_user",
      walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    });

    await recordPendingUpiDeposit({
      userId: user.id,
      amountInr: 1000,
      gatewayRefId: "order_partial_1000",
    });

    const partialPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_partial_500",
            order_id: "order_partial_1000",
            amount: 50000, // ₹500 instead of ₹1,000
            currency: "INR",
            notes: { user_id: user.id },
          },
        },
      },
    });
    const partialSig = signWebhookPayload(
      partialPayload,
      serverEnv.razorpayWebhookSecret
    );
    const partialRes = await webhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/upi", {
        method: "POST",
        body: partialPayload,
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": partialSig,
        },
      })
    );
    expect(partialRes.status).toBe(400);

    const failPayload = JSON.stringify({
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_fail_1",
            order_id: "order_partial_1000",
            amount: 100000,
            currency: "INR",
          },
        },
      },
    });
    const failSig = signWebhookPayload(
      failPayload,
      serverEnv.razorpayWebhookSecret
    );
    const failRes = await webhookPost(
      new NextRequest("http://localhost:3000/api/webhooks/upi", {
        method: "POST",
        body: failPayload,
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": failSig,
        },
      })
    );
    expect(failRes.status).toBe(200);
    const failJson = await failRes.json();
    expect(failJson.failed).toBe(true);
    expect(failJson.ledgerEntry.status).toBe("failed");
  });
});
