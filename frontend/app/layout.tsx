import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "BlinkPet - AI Pixel Pet",
    description: "Adopt, Raise, and Interact with your AI Pixel Pet on Solana",
};

import WalletContextProvider from "../components/WalletContextProvider";

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body>
                <WalletContextProvider>
                    {children}
                </WalletContextProvider>
            </body>
        </html>
    );
}
