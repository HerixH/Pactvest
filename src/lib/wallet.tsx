"use client";

import { KitEventType, Networks, StellarWalletsKit } from "@creit.tech/stellar-wallets-kit";
import { AlbedoModule } from "@creit.tech/stellar-wallets-kit/modules/albedo";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/freighter";
import { HanaModule } from "@creit.tech/stellar-wallets-kit/modules/hana";
import { LobstrModule } from "@creit.tech/stellar-wallets-kit/modules/lobstr";
import { xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { shortAddress } from "@/lib/format";

const VARIAL_WALLET_ID = "997a355c8f682468706a76cff1b004a7115f505fb962dac54b6e9b442dd1c380";
const LOBSTR_WALLET_ID = "76a3d548a08cf402f5c7d021f24fd2881d767084b387a5325df88bc3d4b6f21b";
const SCOPULY_WALLET_ID = "9c78aee7d8a771255942334d06d2cbab89e2178ee49fee4ea3b6c78032fcac76";
/** Public client id published with the Stellar Wallets Kit example. Override with NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID. */
const WALLETCONNECT_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() || "4e0b84f6ba6bedf7c7f041d919a9f039";

type WalletValue = {
  address?: string;
  ready: boolean;
  connect: (anchor?: HTMLElement) => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage: (message: string) => Promise<string>;
  signTransaction: (xdr: string) => Promise<string>;
};

const WalletContext = createContext<WalletValue | null>(null);
const WALLET_CHOICE = "pactvest-wallet-on";
const WALLET_MODULE = "pactvest-wallet-module";
const WALLET_ADDRESS = "pactvest-wallet-address";
let kitReady: Promise<void> | null = null;

function walletChosen() {
  try {
    return window.localStorage.getItem(WALLET_CHOICE) === "1";
  } catch {
    return false;
  }
}

function savedWallet() {
  try {
    return window.localStorage.getItem(WALLET_MODULE) || undefined;
  } catch {
    return undefined;
  }
}

function savedAddress() {
  try {
    return window.localStorage.getItem(WALLET_ADDRESS) || undefined;
  } catch {
    return undefined;
  }
}

function rememberWallet(id: string) {
  try {
    window.localStorage.setItem(WALLET_MODULE, id);
  } catch {
    return;
  }
}

function rememberAddress(address: string) {
  try {
    window.localStorage.setItem(WALLET_ADDRESS, address);
  } catch {
    return;
  }
}

function clearWalletSession() {
  try {
    window.localStorage.removeItem(WALLET_CHOICE);
    window.localStorage.removeItem(WALLET_MODULE);
    window.localStorage.removeItem(WALLET_ADDRESS);
  } catch {
    return;
  }
}

function kitWallet() {
  try {
    return window.localStorage.getItem("@StellarWalletsKit/selectedModuleId") || undefined;
  } catch {
    return undefined;
  }
}

function phoneBrowser() {
  if (typeof window === "undefined") return false;
  if (/Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent)) return true;
  return window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 900;
}

async function kitModules() {
  const extensions = [new VarialModule(), new LobstrModule(), new HanaModule()];
  const web = [new AlbedoModule(), new xBullModule()];
  const { WalletConnectModule, WalletConnectTargetChain } = await import("@creit.tech/stellar-wallets-kit/modules/wallet-connect");
  const mobile = new WalletConnectModule({
    projectId: WALLETCONNECT_PROJECT_ID,
    metadata: {
      name: "Pactvest",
      description: "Agreements and payments on Stellar testnet",
      url: window.location.origin,
      icons: [`${window.location.origin}/brand/hero-mark.png`],
    },
    allowedChains: [WalletConnectTargetChain.TESTNET],
    appKitOptions: {
      featuredWalletIds: [VARIAL_WALLET_ID, LOBSTR_WALLET_ID, SCOPULY_WALLET_ID],
    } as never,
  });
  mobile.productName = "Varial or LOBSTR";
  mobile.productUrl = window.location.origin;
  if (phoneBrowser()) return [mobile, ...web];
  return [...extensions, ...web, mobile];
}

function ensureKit() {
  if (typeof window === "undefined") return Promise.resolve();
  if (!kitReady) {
    kitReady = (async () => {
      const modules = await kitModules();
      const wallet = savedWallet() || kitWallet();
      if (wallet) rememberWallet(wallet);
      const known = modules.some((mod) => mod.productId === wallet);
      StellarWalletsKit.init({
        network: Networks.TESTNET,
        modules,
        ...(wallet && known ? { selectedWalletId: wallet } : {}),
      });
    })().catch((error) => {
      kitReady = null;
      throw error;
    });
  }
  return kitReady;
}

async function waitForMobileWallets() {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const wallets = await StellarWalletsKit.refreshSupportedWallets();
    const row = wallets.find((wallet) => wallet.id === "wallet_connect");
    if (!row || row.isAvailable) return;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

function applySavedWallet() {
  const wallet = savedWallet() || kitWallet();
  if (!wallet) return wallet;
  try {
    StellarWalletsKit.setWallet(wallet);
    rememberWallet(wallet);
  } catch {
    return undefined;
  }
  return wallet;
}

function signVarial(xdr: string, account: string): Promise<string> {
  const messageId = Date.now() + Math.random();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      reject(new Error("The wallet did not respond. Sign the payment again."));
    }, 120000);
    function onMessage(event: MessageEvent) {
      if (event.source !== window) return;
      const data = event.data as {
        source?: string;
        messagedId?: number;
        signedTransaction?: string;
        signerAddress?: string;
        apiError?: { message?: string };
      };
      if (!data || data.source !== "FREIGHTER_EXTERNAL_MSG_RESPONSE" || data.messagedId !== messageId) return;
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      if (data.apiError?.message) {
        reject(new Error(data.apiError.message));
        return;
      }
      if (!data.signedTransaction) {
        reject(new Error("The wallet returned this payment without a signature."));
        return;
      }
      if (data.signerAddress && data.signerAddress !== account) {
        reject(new Error(`Approve the payment as ${shortAddress(account)} in that wallet.`));
        return;
      }
      resolve(data.signedTransaction);
    }
    window.addEventListener("message", onMessage);
    window.postMessage(
      {
        source: "FREIGHTER_EXTERNAL_MSG_REQUEST",
        messageId,
        type: "SUBMIT_TRANSACTION",
        transactionXdr: xdr,
        network: "TESTNET",
        networkPassphrase: Networks.TESTNET,
        accountToSign: account,
      },
      window.location.origin,
    );
  });
}

function signatureBytes(entry: { signature?: { value?: Uint8Array }; toXdrObject?: () => { signature?: Uint8Array } }) {
  if (entry.signature?.value) return entry.signature.value;
  const raw = entry.toXdrObject?.().signature;
  return raw ?? null;
}

async function signedByAccount(signedXdr: string, account: string): Promise<"testnet" | "public" | "none"> {
  const { Keypair, Networks: StellarNetworks, Transaction, TransactionBuilder } = await import("@stellar/stellar-sdk");
  const signatureMatches = (passphrase: string) => {
    try {
      const parsed = TransactionBuilder.fromXDR(signedXdr, passphrase);
      if (!(parsed instanceof Transaction) || parsed.signatures.length === 0) return false;
      const hash = parsed.hash();
      const key = Keypair.fromPublicKey(account);
      return parsed.signatures.some((entry) => {
        try {
          const bytes = signatureBytes(entry);
          return Boolean(bytes && key.verify(hash, bytes));
        } catch {
          return false;
        }
      });
    } catch {
      return false;
    }
  };
  if (signatureMatches(StellarNetworks.TESTNET)) return "testnet";
  if (signatureMatches(StellarNetworks.PUBLIC)) return "public";
  return "none";
}

function resolveSigner(): string {
  const wallet = applySavedWallet();
  if (wallet) return wallet;
  return StellarWalletsKit.selectedModule.productId;
}

async function assertPaymentSignature(signedXdr: string, account: string) {
  const network = await signedByAccount(signedXdr, account);
  if (network === "testnet") return;
  if (network === "public") {
    throw new Error("That wallet signed on Stellar mainnet. Switch it to testnet, then send again.");
  }
  throw new Error(`Approve the payment as ${shortAddress(account)} in the connected wallet.`);
}

function closedByUser(error: unknown) {
  if (typeof error !== "object" || !error) return false;
  const code = "code" in error ? error.code : undefined;
  const message = "message" in error && typeof error.message === "string" ? error.message : "";
  return code === -1 || /closed the modal/i.test(message);
}

function asError(error: unknown) {
  if (error instanceof Error) return error;
  if (typeof error === "object" && error && "message" in error && typeof error.message === "string" && error.message) {
    return new Error(error.message);
  }
  return new Error("The wallet could not complete that request.");
}

export function placeWalletPopup(anchor: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const gap = 8;
  const width = Math.min(352, window.innerWidth - 32);
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < 280 && rect.top > spaceBelow;
  const alignedLeft = rect.width > width ? rect.left : rect.right - width;
  const left = Math.max(16, Math.min(alignedLeft, window.innerWidth - width - 16));
  const root = document.documentElement;
  root.style.setProperty("--wallet-pop-left", `${left}px`);
  root.dataset.walletPop = openAbove ? "above" : "below";
  if (openAbove) {
    root.style.setProperty("--wallet-pop-bottom", `${window.innerHeight - rect.top + gap}px`);
    root.style.removeProperty("--wallet-pop-top");
  } else {
    root.style.setProperty("--wallet-pop-top", `${rect.bottom + gap}px`);
    root.style.removeProperty("--wallet-pop-bottom");
  }
}

function reportsTestnet(network: { network?: string; networkPassphrase?: string }) {
  const passphrase = network.networkPassphrase ?? "";
  const name = network.network ?? "";
  return passphrase === Networks.TESTNET || /^testnet$/i.test(name) || /Test SDF Network/i.test(passphrase);
}

async function assertTestnet() {
  try {
    const network = await StellarWalletsKit.getNetwork();
    if (network && !reportsTestnet(network) && (network.network || network.networkPassphrase)) {
      throw new Error("Switch the wallet to Stellar testnet before sending USDC or XLM.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Switch the wallet")) throw error;
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | undefined>();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void ensureKit();
    const stopState = StellarWalletsKit.on(KitEventType.STATE_UPDATED, (event) => {
      if (!walletChosen()) {
        setAddress(undefined);
        setReady(true);
        return;
      }
      const next = event.payload.address || undefined;
      if (next) {
        rememberAddress(next);
        setAddress(next);
      }
      setReady(true);
    });
    const stopDisconnect = StellarWalletsKit.on(KitEventType.DISCONNECT, () => {
      clearWalletSession();
      setAddress(undefined);
      setReady(true);
    });
    if (!walletChosen()) {
      setAddress(undefined);
      setReady(true);
    } else {
      const remembered = savedAddress();
      if (remembered) setAddress(remembered);
      void StellarWalletsKit.getAddress()
        .then(({ address: current }) => {
          if (!walletChosen()) return;
          if (current) {
            rememberAddress(current);
            setAddress(current);
          }
        })
        .catch(() => {
          if (!walletChosen()) setAddress(undefined);
        })
        .finally(() => setReady(true));
    }
    return () => {
      stopState();
      stopDisconnect();
    };
  }, []);

  const value: WalletValue = {
    address,
    ready,
    async connect(anchor?: HTMLElement) {
      await ensureKit();
      if (phoneBrowser()) await waitForMobileWallets();
      if (anchor) placeWalletPopup(anchor);
      try {
        const result = await StellarWalletsKit.authModal();
        window.localStorage.setItem(WALLET_CHOICE, "1");
        rememberWallet(StellarWalletsKit.selectedModule.productId);
        rememberAddress(result.address);
        setAddress(result.address);
      } catch (error) {
        if (closedByUser(error)) return;
        throw asError(error);
      }
    },
    async disconnect() {
      clearWalletSession();
      setAddress(undefined);
      await StellarWalletsKit.disconnect();
    },
    async signMessage(message: string) {
      await ensureKit();
      if (!address) throw new Error("Connect a Stellar wallet");
      resolveSigner();
      let signed;
      try {
        signed = await StellarWalletsKit.signMessage(message, {
          address,
          networkPassphrase: Networks.TESTNET,
        });
      } catch (error) {
        throw asError(error);
      }
      return signed.signedMessage;
    },
    async signTransaction(xdr: string) {
      await ensureKit();
      if (!address) throw new Error("Connect a Stellar wallet");
      const moduleId = resolveSigner();
      await assertTestnet();
      let signedXdr: string;
      try {
        if (moduleId === "varial" || moduleId === "freighter") {
          signedXdr = await signVarial(xdr, address);
        } else {
          const signed = await StellarWalletsKit.signTransaction(xdr, {
            address,
            networkPassphrase: Networks.TESTNET,
          });
          if (!signed.signedTxXdr) throw new Error("The wallet returned this payment without a signature.");
          signedXdr = signed.signedTxXdr;
        }
      } catch (error) {
        throw asError(error);
      }
      await assertPaymentSignature(signedXdr, address);
      return signedXdr;
    },
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const value = useContext(WalletContext);
  if (!value) throw new Error("Wallet is unavailable");
  return value;
}

export function useAccount() {
  const { address } = useWallet();
  return { address, isConnected: Boolean(address) };
}

export function useSignMessage() {
  const { signMessage } = useWallet();
  return {
    signMessageAsync: async ({ message }: { message: string }) => signMessage(message),
  };
}

export function useHoldings(account?: string) {
  const [holdings, setHoldings] = useState<{ usdc?: bigint; xlm: string | null; usdcText: string | null; found: boolean } | undefined>(undefined);

  useEffect(() => {
    if (!account) {
      setHoldings(undefined);
      return;
    }
    let cancelled = false;
    async function read() {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        try {
          const response = await fetch(`/api/balance?wallet=${encodeURIComponent(account!)}`);
          if (!response.ok) throw new Error("balance");
          const data = (await response.json()) as { balance?: string | null; xlm?: string | null; usdc?: string | null; found?: boolean };
          if (cancelled) return;
          if (data.found !== true && data.found !== false) throw new Error("balance");
          setHoldings({
            usdc: typeof data.balance === "string" ? BigInt(data.balance) : undefined,
            xlm: data.xlm ?? null,
            usdcText: data.usdc ?? null,
            found: data.found,
          });
          return;
        } catch {
          if (cancelled || attempt === 3) return;
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
      }
    }
    void read();
    return () => {
      cancelled = true;
    };
  }, [account]);

  return holdings;
}

export function balanceText(holdings: { xlm: string | null; usdcText: string | null; found?: boolean } | undefined) {
  if (!holdings || holdings.found !== true) return holdings?.found === false ? "Wallet is not on Stellar testnet yet" : "Reading XLM and USDC…";
  return `${holdings.xlm ?? "0"} XLM · ${holdings.usdcText ?? "0"} USDC`;
}

export function useUsdcBalance(account?: string) {
  return useHoldings(account)?.usdc;
}
