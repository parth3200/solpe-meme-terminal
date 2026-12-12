import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getPortfolioData } from "@/lib/store";
import { formatTdsStatementCsv } from "@/lib/tds";

const querySchema = z.object({
  privyDid: z.string().min(3).default("did:privy:solpe_demo_trader"),
  walletAddress: z
    .string()
    .min(32)
    .default("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"),
  format: z.enum(["json", "csv"]).default("json"),
});

export async function GET(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`portfolio:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const parsed = querySchema.safeParse({
    privyDid:
      req.nextUrl.searchParams.get("privyDid") || "did:privy:solpe_demo_trader",
    walletAddress:
      req.nextUrl.searchParams.get("walletAddress") ||
      "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    format: req.nextUrl.searchParams.get("format") || "json",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid portfolio parameters", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const portfolio = await getPortfolioData({
      privyDid: parsed.data.privyDid,
      walletAddress: parsed.data.walletAddress,
    });

    if (parsed.data.format === "csv") {
      const csv = formatTdsStatementCsv(portfolio.recentTrades);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="solpe-vda-tds-${portfolio.taxReport.financialYear.replace(/\s+/g, "_")}.csv"`,
        },
      });
    }

    return NextResponse.json(portfolio);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load portfolio";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
