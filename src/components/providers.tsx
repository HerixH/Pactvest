"use client";

import { type ReactNode } from "react";
import { ProfileProvider } from "@/components/profile-card";
import { ThemeProvider } from "@/components/theme";
import { WalletProvider } from "@/lib/wallet";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <WalletProvider>
        <ProfileProvider>{children}</ProfileProvider>
      </WalletProvider>
    </ThemeProvider>
  );
}
