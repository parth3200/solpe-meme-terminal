import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as swapOrderPost } from "@/app/api/swap/order/route";
import { POST as swapExecutePost } from "@/app/api/swap/execute/route";
import { POST as createPaymentOrderPost } from "@/app/api/payments/create-order/route";
import { GET as portfolioGet } from "@/app/api/portfolio/route";
import { resetSandboxStoreForTests } from "@/lib/store";

const WIF_MINT = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
const WALLET = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const PRIVY_DID = "did:privy:api_test_user";

describe("Swap, Payment Order, and Portfolio API Routes", () => {
  beforeEach(() => {
    resetSandboxStoreForTests();
  });

  it("rejects invalid Solana mint addresses on /api/swap/order", async () => {
    const req = new NextRequest("http://localhost:3000/api/swap/order", {
      method: "POST",
      body: JSON.stringify({
        tokenMint: "not-a-valid-mint",
        side: "BUY",
        amountInr: 1000,
        takerWalletAddress: WALLET,
      }),
    });

    const res = await swapOrderPost(req);
    expect(res.status).toBe(400);
  });

  it("quotes and executes a gasless INR->Meme swap and logs 1% TDS", async () => {
    const orderReq = new NextRequest("http://localhost:3000/api/swap/order", {
      method: "POST",
      body: JSON.stringify({
        tokenMint: WIF_MINT,
        tokenSymbol: "WIF",
        side: "BUY",
        amountInr: 2000,
        takerWalletAddress: WALLET,
      }),
    });
    const orderRes = await swapOrderPost(orderReq);
    expect(orderRes.status).toBe(200);
    const { quote } = await orderRes.json();
    expect(quote.breakdown.tdsDeductedInr).toBe(20);
    expect(quote.gasless).toBe(true);

    const execReq = new NextRequest("http://localhost:3000/api/swap/execute", {
      method: "POST",
      body: JSON.stringify({
        orderId: quote.orderId,
        privyDid: PRIVY_DID,
        walletAddress: WALLET,
        tokenMint: WIF_MINT,
        tokenSymbol: "WIF",
        side: "BUY",
        amountInr: 2000,
        estimatedTokenAmount: quote.estimatedTokenAmount,
      }),
    });
    const execRes = await swapExecutePost(execReq);
    expect(execRes.status).toBe(200);
    const execJson = await execRes.json();
    expect(execJson.trade.tdsDeductedInr).toBe(20);
    // Fresh user starts with ₹25,000 sandbox balance -> ₹23,000 remaining
    expect(execJson.newBalanceInr).toBe(23000);

    // Execute SELL of half the position and confirm 1% TDS + INR credit
    const sellExecReq = new NextRequest("http://localhost:3000/api/swap/execute", {
      method: "POST",
      body: JSON.stringify({
        orderId: "jup_sbx_sell_half",
        privyDid: PRIVY_DID,
        walletAddress: WALLET,
        tokenMint: WIF_MINT,
        tokenSymbol: "WIF",
        side: "SELL",
        amountInr: 1000,
        estimatedTokenAmount: Number((quote.estimatedTokenAmount / 2).toFixed(6)),
      }),
    });
    const sellExecRes = await swapExecutePost(sellExecReq);
    expect(sellExecRes.status).toBe(200);
    const sellJson = await sellExecRes.json();
    expect(sellJson.trade.tdsDeductedInr).toBe(10);
    // ₹23,000 + (₹1,000 - ₹10 TDS - ₹5 fee = ₹985) = ₹23,985
    expect(sellJson.newBalanceInr).toBe(23985);

    const portReq = new NextRequest(
      `http://localhost:3000/api/portfolio?privyDid=${encodeURIComponent(
        PRIVY_DID
      )}&walletAddress=${WALLET}`
    );
    const portRes = await portfolioGet(portReq);
    expect(portRes.status).toBe(200);
    const portJson = await portRes.json();
    expect(portJson.taxReport.totalTdsDeductedInr).toBe(30);
    expect(portJson.holdings.length).toBe(1);
    expect(portJson.holdings[0].tokenSymbol).toBe("WIF");
  });

  it("rejects SELL when user does not hold enough tokens", async () => {
    const sellReq = new NextRequest("http://localhost:3000/api/swap/execute", {
      method: "POST",
      body: JSON.stringify({
        orderId: "jup_sbx_oversell",
        privyDid: PRIVY_DID,
        walletAddress: WALLET,
        tokenMint: WIF_MINT,
        tokenSymbol: "WIF",
        side: "SELL",
        amountInr: 1000,
        estimatedTokenAmount: 10,
      }),
    });
    const sellRes = await swapExecutePost(sellReq);
    expect(sellRes.status).toBe(400);
    const errJson = await sellRes.json();
    expect(errJson.error).toContain("Insufficient WIF balance");
  });

  it("rejects swap execution exceeding available INR balance", async () => {
    const execReq = new NextRequest("http://localhost:3000/api/swap/execute", {
      method: "POST",
      body: JSON.stringify({
        orderId: "jup_sbx_overspend",
        privyDid: PRIVY_DID,
        walletAddress: WALLET,
        tokenMint: WIF_MINT,
        tokenSymbol: "WIF",
        side: "BUY",
        amountInr: 50000,
      }),
    });
    const execRes = await swapExecutePost(execReq);
    expect(execRes.status).toBe(400);
    const errJson = await execRes.json();
    expect(errJson.error).toContain("Insufficient INR balance");
  });

  it("creates UPI deposit QR intent and validates withdrawal VPA", async () => {
    const depReq = new NextRequest(
      "http://localhost:3000/api/payments/create-order",
      {
        method: "POST",
        body: JSON.stringify({
          privyDid: PRIVY_DID,
          walletAddress: WALLET,
          action: "deposit",
          amountInr: 1500,
          upiApp: "gpay",
        }),
      }
    );
    const depRes = await createPaymentOrderPost(depReq);
    expect(depRes.status).toBe(200);
    const depJson = await depRes.json();
    expect(depJson.order.upiUri).toContain("upi://pay?");
    expect(depJson.order.intentUrls.gpay).toContain("tez://upi/pay?");

    const badWdReq = new NextRequest(
      "http://localhost:3000/api/payments/create-order",
      {
        method: "POST",
        body: JSON.stringify({
          privyDid: PRIVY_DID,
          walletAddress: WALLET,
          action: "withdraw",
          amountInr: 500,
          upiVpa: "invalid-vpa",
        }),
      }
    );
    const badWdRes = await createPaymentOrderPost(badWdReq);
    expect(badWdRes.status).toBe(400);
  });
});
