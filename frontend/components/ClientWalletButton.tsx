"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useEffect, useState, useRef } from "react";
import { LocalWalletName } from "../utils/LocalWalletAdapter";

export default function ClientWalletButton() {
    const { select, wallets, publicKey, disconnect, connected, connecting } = useWallet();
    const [mounted, setMounted] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMounted(true);
        
        // Click outside to close modal
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowModal(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    if (!mounted) return null;

    const handleConnect = async (walletName: any) => {
        try {
            select(walletName);
            setShowModal(false);
            // AutoConnect should trigger, or we can manually connect if needed
            // But usually select() is enough if autoConnect is on.
            // If autoConnect is off, we need to call connect() in a useEffect when wallet changes.
        } catch (e) {
            console.error("Connection failed", e);
            alert("Connection failed: " + JSON.stringify(e));
        }
    };

    if (connected && publicKey) {
        return (
            <div className="relative" ref={dropdownRef}>
                <button 
                    onClick={() => setShowModal(!showModal)}
                    className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20"
                >
                    <span>{publicKey.toBase58().slice(0, 4)}...{publicKey.toBase58().slice(-4)}</span>
                </button>

                {showModal && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50">
                        <button 
                            onClick={() => {
                                navigator.clipboard.writeText(publicKey.toBase58());
                                setShowModal(false);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-gray-50 text-sm font-medium text-gray-700 border-b border-gray-50"
                        >
                            📋 Copy Address
                        </button>
                        <button 
                            onClick={() => {
                                disconnect();
                                setShowModal(false);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-red-50 text-sm font-bold text-red-600"
                        >
                            ❌ Disconnect
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setShowModal(!showModal)}
                className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20"
                disabled={connecting}
            >
                {connecting ? "Connecting..." : "Select Wallet"}
            </button>

            {showModal && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50 p-2 space-y-1">
                    {wallets.map((wallet) => (
                        <button
                            key={wallet.adapter.name}
                            onClick={() => handleConnect(wallet.adapter.name)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-indigo-50 rounded-lg text-left transition-colors"
                        >
                            {wallet.adapter.icon && (
                                <img src={wallet.adapter.icon} alt={wallet.adapter.name} className="w-6 h-6" />
                            )}
                            <span className="font-bold text-gray-700 text-sm">{wallet.adapter.name}</span>
                            {wallet.readyState === "Installed" && (
                                <span className="ml-auto text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">
                                    Detected
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
