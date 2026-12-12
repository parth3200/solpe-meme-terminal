import { afterEach, describe, expect, it } from "vitest";
import { isLiveMoneyEnabled, isRazorpayConfigured } from "@/lib/env";
import { executeJupiterUltraOrder } from "@/lib/jupiter";
import { createUpiDepositOrder } from "@/lib/upi";

describe("SANDBOX_ONLY Compliance Gate", () => {
  const prevSandbox = process.env.SANDBOX_ONLY;
  const prevPublicSandbox = process.env.NEXT_PUBLIC_SANDBOX_ONLY;

  afterEach(() => {
    if (prevSandbox === undefined) delete process.env.SANDBOX_ONLY;
    else process.env.SANDBOX_ONLY = prevSandbox;

    if (prevPublicSandbox === undefined) delete process.env.NEXT_PUBLIC_SANDBOX_ONLY;
    else process.env.NEXT_PUBLIC_SANDBOX_ONLY = prevPublicSandbox;
  });

  it("fails closed when SANDBOX_ONLY is unset or true", () => {
    delete process.env.SANDBOX_ONLY;
    delete process.env.NEXT_PUBLIC_SANDBOX_ONLY;
    expect(isLiveMoneyEnabled()).toBe(false);
    expect(isRazorpayConfigured()).toBe(false);

    process.env.SANDBOX_ONLY = "true";
    process.env.NEXT_PUBLIC_SANDBOX_ONLY = "false";
    expect(isLiveMoneyEnabled()).toBe(false);
  });

  it("forces UPI deposit orders and Jupiter execution into sandbox mode when gated", async () => {
    process.env.SANDBOX_ONLY = "true";
    process.env.NEXT_PUBLIC_SANDBOX_ONLY = "true";

    const order = await createUpiDepositOrder({
      userId: "usr_gate_test",
      amountInr: 500,
    });
    expect(order.mode).toBe("sandbox");

    const swap = await executeJupiterUltraOrder({
      orderId: "live_order_should_stay_sandbox",
      signedTransactionBase64: "ZmFrZV9zaWduZWRfdHg=",
    });
    expect(swap.mode).toBe("sandbox");
  });

  it("only enables live money gate when BOTH server and public flags are false", () => {
    process.env.SANDBOX_ONLY = "false";
    process.env.NEXT_PUBLIC_SANDBOX_ONLY = "false";
    expect(isLiveMoneyEnabled()).toBe(true);
  });
});
