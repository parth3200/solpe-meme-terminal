export const serverEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  appName: process.env.NEXT_PUBLIC_APP_NAME || "SolPe",
  usdToInrRate: Number(process.env.NEXT_PUBLIC_USD_TO_INR_RATE || "86.50") || 86.5,

  // Fail-closed compliance gate: live INR/UPI rails and mainnet execution stay
  // disabled unless BOTH SANDBOX_ONLY=false and NEXT_PUBLIC_SANDBOX_ONLY=false.
  sandboxOnly:
    process.env.SANDBOX_ONLY !== "false" ||
    process.env.NEXT_PUBLIC_SANDBOX_ONLY !== "false",

  privyAppId: process.env.NEXT_PUBLIC_PRIVY_APP_ID || "",
  privyAppSecret: process.env.PRIVY_APP_SECRET || "",

  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",

  jupiterApiKey: process.env.JUPITER_API_KEY || "",
  jupiterUltraBaseUrl:
    process.env.JUPITER_ULTRA_BASE_URL || "https://api.jup.ag/ultra/v1",
  jupiterReferralAccount: process.env.JUPITER_REFERRAL_ACCOUNT || "",
  jupiterReferralFeeBps:
    Number(process.env.JUPITER_REFERRAL_FEE_BPS || "50") || 50,

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret:
    process.env.RAZORPAY_WEBHOOK_SECRET || "solpe_sandbox_webhook_secret",
  merchantUpiVpa: process.env.NEXT_PUBLIC_MERCHANT_UPI_VPA || "solpe@icici",
  merchantName: process.env.NEXT_PUBLIC_MERCHANT_NAME || "SolPe VDA Escrow",

  heliusRpcUrl: process.env.HELIUS_RPC_URL || "",
  birdeyeApiKey: process.env.BIRDEYE_API_KEY || "",
  webacyApiKey: process.env.WEBACY_API_KEY || "",
  webacyApiUrl: process.env.WEBACY_API_URL || "https://api.webacy.com",
  dexScreenerApiUrl:
    process.env.DEXSCREENER_API_URL || "https://api.dexscreener.com",

  panHashSalt:
    process.env.PAN_HASH_SALT || "solpe-dev-pan-salt-change-in-production",
  platformFeeBps: Number(process.env.PLATFORM_FEE_BPS || "50") || 50,
  tdsRateBps: Number(process.env.TDS_RATE_BPS || "100") || 100,
};

export function isRealConfigValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith("your_") ||
    trimmed.startsWith("rzp_test_your_") ||
    trimmed.startsWith("replace-with-") ||
    trimmed.includes("your-project.supabase.co") ||
    trimmed.endsWith("api-key=") ||
    trimmed.includes("your_helius_api_key")
  ) {
    return false;
  }
  return true;
}

export function isLiveMoneyEnabled(): boolean {
  return (
    process.env.SANDBOX_ONLY === "false" &&
    process.env.NEXT_PUBLIC_SANDBOX_ONLY === "false"
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    isRealConfigValue(serverEnv.supabaseUrl) &&
      isRealConfigValue(serverEnv.supabaseServiceRoleKey) &&
      serverEnv.supabaseUrl.startsWith("http")
  );
}

export function isRazorpayConfigured(): boolean {
  if (!isLiveMoneyEnabled()) {
    return false;
  }
  return Boolean(
    isRealConfigValue(serverEnv.razorpayKeyId) &&
      isRealConfigValue(serverEnv.razorpayKeySecret)
  );
}

export function isJupiterConfigured(): boolean {
  return isRealConfigValue(serverEnv.jupiterApiKey);
}

export function isPrivyConfigured(): boolean {
  return isRealConfigValue(serverEnv.privyAppId);
}

export function isWebacyConfigured(): boolean {
  return isRealConfigValue(serverEnv.webacyApiKey);
}
