import {
    BaseMessageSignerWalletAdapter,
    WalletName,
    WalletReadyState,
} from "@solana/wallet-adapter-base";
import { Keypair, PublicKey, Transaction, TransactionVersion, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";

export const LocalWalletName = "Local Persistent Wallet" as WalletName<"Local Persistent Wallet">;

export class LocalPersistentWalletAdapter extends BaseMessageSignerWalletAdapter {
    name = LocalWalletName;
    url = "https://solana.com";
    icon = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJjdXJyZW50Q29sb3IiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMjEgMTZWMThIMlYxNkgwVjE4SDJWMjFIMjFWMThIMjFWMTZIMjFabS0xMC00djhIMTFWMTJaIiBmaWxsPSJjdXJyZW50Q29sb3IiLz48L3N2Zz4="; // Simple placeholder icon
    supportedTransactionVersions?: ReadonlySet<TransactionVersion> = new Set(["legacy", 0]);

    private _connecting: boolean;
    private _wallet: Keypair | null;
    private _publicKey: PublicKey | null;
    private _readyState: WalletReadyState = WalletReadyState.Installed;

    constructor() {
        super();
        this._connecting = false;
        this._wallet = null;
        this._publicKey = null;
    }

    get publicKey() {
        return this._publicKey;
    }

    get connecting() {
        return this._connecting;
    }

    get readyState() {
        return this._readyState;
    }

    async connect(): Promise<void> {
        try {
            if (this.connected || this.connecting) return;
            this._connecting = true;

            let secretKeyStr = localStorage.getItem("local_wallet_secret_key");
            let keypair: Keypair;

            if (secretKeyStr) {
                try {
                    const secretKey = bs58.decode(secretKeyStr);
                    keypair = Keypair.fromSecretKey(secretKey);
                } catch (e) {
                    // Invalid key, generate new
                    keypair = Keypair.generate();
                    localStorage.setItem("local_wallet_secret_key", bs58.encode(keypair.secretKey));
                }
            } else {
                keypair = Keypair.generate();
                localStorage.setItem("local_wallet_secret_key", bs58.encode(keypair.secretKey));
            }

            this._wallet = keypair;
            this._publicKey = keypair.publicKey;
            this.emit("connect", this._publicKey);
        } catch (error: any) {
            this.emit("error", error);
            throw error;
        } finally {
            this._connecting = false;
        }
    }

    async disconnect(): Promise<void> {
        this._wallet = null;
        this._publicKey = null;
        this.emit("disconnect");
    }

    async signTransaction<T extends Transaction | VersionedTransaction>(transaction: T): Promise<T> {
        if (!this._wallet) throw new Error("Not connected");

        if (isVersionedTransaction(transaction)) {
            transaction.sign([this._wallet]);
        } else {
            transaction.partialSign(this._wallet);
        }

        return transaction;
    }

    async signAllTransactions<T extends Transaction | VersionedTransaction>(transactions: T[]): Promise<T[]> {
        if (!this._wallet) throw new Error("Not connected");
        for (const transaction of transactions) {
            if (isVersionedTransaction(transaction)) {
                transaction.sign([this._wallet]);
            } else {
                transaction.partialSign(this._wallet);
            }
        }
        return transactions;
    }

    async signMessage(message: Uint8Array): Promise<Uint8Array> {
        if (!this._wallet) throw new Error("Not connected");
        // Simplified signature for demo
        return new Uint8Array(64); // Mock signature
    }
}

function isVersionedTransaction(transaction: Transaction | VersionedTransaction): transaction is VersionedTransaction {
    return "version" in transaction;
}
