"use client";

import { useMemo } from "react";
import {
    ConnectionProvider,
    WalletProvider,
} from "@solana/wallet-adapter-react";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { config } from "../config";
import { LocalPersistentWalletAdapter } from "../utils/LocalWalletAdapter";

// Import styles
require("@solana/wallet-adapter-react-ui/styles.css");

export default function WalletContextProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    // 从配置中读取 RPC URL
    const endpoint = useMemo(() => config.solana.rpcUrl, []);

    const wallets = useMemo(
        () => [
            new LocalPersistentWalletAdapter(), // Use our new persistent wallet
            new PhantomWalletAdapter(),
            // Removed Solflare and Burner to reduce conflicts/noise in local dev
        ],
        []
    );

    return (
        <ConnectionProvider endpoint={endpoint}>
            {/* AutoConnect enabled to help persistence */}
            <WalletProvider wallets={wallets} autoConnect={true}>
                <WalletModalProvider>{children}</WalletModalProvider>
            </WalletProvider>
        </ConnectionProvider>
    );
}
