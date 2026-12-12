import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "SolPe — Instant Solana Meme Trading in ₹ INR via UPI",
  description:
    "Zero-friction Solana meme coin terminal for India. Seedless wallets, 1-tap UPI deposits, gasless Jupiter Ultra swaps, and automated 1% VDA TDS compliance.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06080c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#06080c] font-sans text-zinc-100 selection:bg-lime-400/30 selection:text-lime-200">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
