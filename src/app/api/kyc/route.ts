import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyUserKyc } from "@/lib/store";
import { hashPanNumber } from "@/lib/tds";

const kycSchema = z.object({
  privyDid: z.string().min(3),
  walletAddress: z.string().min(32),
  panNumber: z
    .string()
    .regex(/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/, "Enter a valid 10-character PAN (e.g. ABCDE1234F)"),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = kycSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid PAN format" },
      { status: 400 }
    );
  }

  try {
    const panHash = hashPanNumber(parsed.data.panNumber);
    const user = await verifyUserKyc({
      privyDid: parsed.data.privyDid,
      walletAddress: parsed.data.walletAddress,
      panHash,
    });
    return NextResponse.json({ user, verified: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "KYC verification failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
