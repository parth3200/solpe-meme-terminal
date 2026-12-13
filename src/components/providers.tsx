"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PrivyProvider, usePrivy } from "@privy-io/react-auth";
import {
  toSolanaWalletConnectors,
  useCreateWallet,
} from "@privy-io/react-auth/solana";
import type { PortfolioResponse, TokenMarketData } from "@/types";
import { Navbar } from "./Navbar";
import { DepositWithdrawModal } from "./DepositWithdrawModal";
import { TradeDrawer } from "./TradeDrawer";

const DEMO_DID = "did:privy:solpe_demo_trader";
const DEMO_WALLET = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

interface SolPeContextValue {
  privyDid: string;
  walletAddress: string;
  displayName: string;
  authenticated: boolean;
  isPrivyLive: boolean;
  inrBalance: number;
  portfolio: PortfolioResponse | null;
  loadingPortfolio: boolean;
  refreshPortfolio: () => Promise<void>;
  signIn: () => void;
  signOut: () => void;
  openDepositModal: (tab?: "deposit" | "withdraw") => void;
  openTradeDrawer: (token: TokenMarketData, side?: "BUY" | "SELL") => void;
}

const SolPeContext = createContext<SolPeContextValue | null>(null);

export function useSolPe(): SolPeContextValue {
  const ctx = useContext(SolPeContext);
  if (!ctx) {
    throw new Error("useSolPe must be used inside <Providers>");
  }
  return ctx;
}

function SolPeShell({
  children,
  isPrivyLive,
  privyDid,
  walletAddress,
  walletReady = true,
  displayName,
  authenticated,
  onSignIn,
  onSignOut,
}: {
  children: React.ReactNode;
  isPrivyLive: boolean;
  privyDid: string;
  walletAddress: string;
  walletReady?: boolean;
  displayName: string;
  authenticated: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}) {
  const [portfolio, setPortfolio] = useState<PortfolioResponse | null>(null);
  const [loadingPortfolio, setLoadingPortfolio] = useState<boolean>(true);
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositTab, setDepositTab] = useState<"deposit" | "withdraw">("deposit");
  const [tradeToken, setTradeToken] = useState<TokenMarketData | null>(null);
  const [tradeSide, setTradeSide] = useState<"BUY" | "SELL">("BUY");

  const refreshPortfolio = useCallback(async () => {
    if (!walletReady) return;
    try {
      setLoadingPortfolio(true);
      const qs = new URLSearchParams({
        privyDid,
        walletAddress,
      }).toString();
      const res = await fetch(`/api/portfolio?${qs}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as PortfolioResponse;
        setPortfolio(data);
      }
    } finally {
      setLoadingPortfolio(false);
    }
  }, [privyDid, walletAddress, walletReady]);

  useEffect(() => {
    void refreshPortfolio();
  }, [refreshPortfolio]);

  const openDepositModal = useCallback((tab: "deposit" | "withdraw" = "deposit") => {
    setDepositTab(tab);
    setDepositOpen(true);
  }, []);

  const openTradeDrawer = useCallback(
    (token: TokenMarketData, side: "BUY" | "SELL" = "BUY") => {
      setTradeToken(token);
      setTradeSide(side);
    },
    []
  );

  const value = useMemo<SolPeContextValue>(
    () => ({
      privyDid,
      walletAddress,
      displayName,
      authenticated,
      isPrivyLive,
      inrBalance: portfolio?.inrBalance ?? 0,
      portfolio,
      loadingPortfolio,
      refreshPortfolio,
      signIn: onSignIn,
      signOut: onSignOut,
      openDepositModal,
      openTradeDrawer,
    }),
    [
      privyDid,
      walletAddress,
      displayName,
      authenticated,
      isPrivyLive,
      portfolio,
      loadingPortfolio,
      refreshPortfolio,
      onSignIn,
      onSignOut,
      openDepositModal,
      openTradeDrawer,
    ]
  );

  return (
    <SolPeContext.Provider value={value}>
      <div className="min-h-screen flex flex-col bg-[#06080c]">
        <Navbar />
        <main className="flex-1">{children}</main>
      </div>

      <DepositWithdrawModal
        open={depositOpen}
        initialTab={depositTab}
        onClose={() => setDepositOpen(false)}
      />

      <TradeDrawer
        token={tradeToken}
        initialSide={tradeSide}
        onClose={() => setTradeToken(null)}
      />
    </SolPeContext.Provider>
  );
}

function PrivyConnectedBridge({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { createWallet } = useCreateWallet();
  const creatingWalletForUser = useRef<string | null>(null);

  const solanaWallet = user?.linkedAccounts?.find(
    (acc) => acc.type === "wallet" && acc.chainType === "solana"
  );
  const resolvedSolanaAddress =
    solanaWallet && "address" in solanaWallet ? solanaWallet.address : null;

  useEffect(() => {
    if (!ready || !authenticated || !user?.id || resolvedSolanaAddress) {
      return;
    }
    if (creatingWalletForUser.current === user.id) {
      return;
    }
    creatingWalletForUser.current = user.id;
    void createWallet().catch(() => {
      creatingWalletForUser.current = null;
    });
  }, [ready, authenticated, user?.id, resolvedSolanaAddress, createWallet]);

  const walletAddress = resolvedSolanaAddress || DEMO_WALLET;
  const walletReady = !authenticated || Boolean(resolvedSolanaAddress);
  const privyDid = authenticated && user?.id ? user.id : DEMO_DID;
  const displayName =
    user?.google?.name ||
    user?.email?.address?.split("@")[0] ||
    user?.phone?.number ||
    (authenticated
      ? resolvedSolanaAddress
        ? `${resolvedSolanaAddress.slice(0, 4)}...${resolvedSolanaAddress.slice(-4)}`
        : "Creating wallet..."
      : "Aarav.sol");

  return (
    <SolPeShell
      isPrivyLive={ready}
      privyDid={privyDid}
      walletAddress={walletAddress}
      walletReady={walletReady}
      displayName={displayName}
      authenticated={authenticated}
      onSignIn={() => login()}
      onSignOut={() => void logout()}
    >
      {children}
    </SolPeShell>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const rawPrivyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "";
  const privyAppId = rawPrivyAppId.startsWith("your_") ? "" : rawPrivyAppId;
  const [sandboxAuthed, setSandboxAuthed] = useState(true);

  const solanaConnectors = useMemo(
    () =>
      toSolanaWalletConnectors({
        shouldAutoConnect: false,
      }),
    []
  );

  if (!privyAppId) {
    return (
      <SolPeShell
        isPrivyLive={false}
        privyDid={DEMO_DID}
        walletAddress={DEMO_WALLET}
        displayName="Aarav.sol"
        authenticated={sandboxAuthed}
        onSignIn={() => setSandboxAuthed(true)}
        onSignOut={() => setSandboxAuthed(false)}
      >
        {children}
      </SolPeShell>
    );
  }

  return (
    <PrivyProvider
      appId={privyAppId}
      config={{
        appearance: {
          theme: "dark",
          accentColor: "#a3e635",
          walletChainType: "solana-only",
          walletList: ["phantom", "solflare", "backpack"],
          landingHeader: "Sign in to SolPe — Seedless Solana Wallet",
        },
        loginMethods: ["google", "email", "sms", "wallet"],
        embeddedWallets: {
          solana: {
            createOnLogin: "users-without-wallets",
          },
          showWalletUIs: false,
        },
        externalWallets: {
          solana: {
            connectors: solanaConnectors,
          },
        },
      }}
    >
      <PrivyConnectedBridge>{children}</PrivyConnectedBridge>
    </PrivyProvider>
  );
}
