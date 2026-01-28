import { useState, useEffect } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import * as token from "@solana/spl-token";

export const DevTools = ({
    onMintSet,
    configAccount,
    initConfig,
}: {
    onMintSet: (mint: PublicKey | null) => void;
    configAccount: any | null;
    initConfig: (foodMint: PublicKey, treasury: PublicKey) => Promise<void>;
}) => {
    const { connection } = useConnection();
    const { publicKey, sendTransaction } = useWallet();
    const [mintAddress, setMintAddress] = useState<string>("");
    const [loading, setLoading] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);

    // Sync with local storage
    useEffect(() => {
        const saved = localStorage.getItem("blinkpet_food_mint");
        if (saved) {
             setMintAddress(saved);
             try { onMintSet(new PublicKey(saved)); } catch (e) {}
        }
    }, [onMintSet]);

    // Priority: Chain Config > Local Storage
    const configMint: PublicKey | null = configAccount?.foodMint ?? configAccount?.food_mint ?? null;
    const activeMint: PublicKey | null = configMint ?? (mintAddress ? new PublicKey(mintAddress) : null);
    
    // Derived states
    const isConfigured = !!configAccount;

    const airdropSol = async () => {
        if (!publicKey) return;
        setLoading(true);
        try {
            const sig = await connection.requestAirdrop(publicKey, 2 * LAMPORTS_PER_SOL);
            const latestBlockhash = await connection.getLatestBlockhash();
            await connection.confirmTransaction({ signature: sig, ...latestBlockhash }, "confirmed");
            alert("已空投 2 SOL");
        } catch (e) {
            console.error(e);
            alert("空投失败 (可能已达限额)");
        } finally {
            setLoading(false);
        }
    };

    const createMint = async () => {
        if (!publicKey) return;
        setLoading(true);
        try {
            const mintKeypair = Keypair.generate();
            const lamports = await token.getMinimumBalanceForRentExemptMint(connection);

            const transaction = new Transaction().add(
                SystemProgram.createAccount({
                    fromPubkey: publicKey,
                    newAccountPubkey: mintKeypair.publicKey,
                    space: token.MINT_SIZE,
                    lamports,
                    programId: token.TOKEN_PROGRAM_ID,
                }),
                token.createInitializeMintInstruction(
                    mintKeypair.publicKey,
                    9,
                    publicKey,
                    publicKey,
                    token.TOKEN_PROGRAM_ID
                )
            );

            const signature = await sendTransaction(transaction, connection, { signers: [mintKeypair] });
            const latestBlockhash = await connection.getLatestBlockhash();
            await connection.confirmTransaction({ signature, ...latestBlockhash }, "confirmed");

            const mintStr = mintKeypair.publicKey.toBase58();
            setMintAddress(mintStr);
            localStorage.setItem("blinkpet_food_mint", mintStr);
            localStorage.setItem("blinkpet_food_mint_owner", publicKey.toBase58());
            
            onMintSet(mintKeypair.publicKey);
            
            // Auto-mint to user immediately for convenience
            await mintToUserInternal(mintKeypair.publicKey);
            
            alert(`初始化成功! 代币: ${mintStr.slice(0,6)}...`);
        } catch (e) {
            console.error(e);
            alert("创建代币失败");
        } finally {
            setLoading(false);
        }
    };

    const mintToUserInternal = async (mint: PublicKey) => {
        if (!publicKey) return;
        const ata = await token.getAssociatedTokenAddress(mint, publicKey);
        const info = await connection.getAccountInfo(ata);
        const txn = new Transaction();
        if (!info) {
            txn.add(token.createAssociatedTokenAccountInstruction(publicKey, ata, publicKey, mint));
        }
        txn.add(token.createMintToInstruction(mint, ata, publicKey, 100 * (10 ** 9), [], token.TOKEN_PROGRAM_ID));
        const sig = await sendTransaction(txn, connection);
        const latestBlockhash = await connection.getLatestBlockhash();
        await connection.confirmTransaction({ signature: sig, ...latestBlockhash }, "confirmed");
    };

    const mintToUser = async () => {
        if (!publicKey || !activeMint) return;
        setLoading(true);
        try {
            await mintToUserInternal(activeMint);
            alert("已领取 100 $FOOD 测试币");
        } catch (e: any) {
            console.error(e);
            
            // Check for specific instruction error "0x4" (OwnerMismatch)
            // or typical logs
            const msg = e?.message || JSON.stringify(e);
            if (msg.includes("0x4") || msg.includes("OwnerMismatch") || msg.includes("owner does not match")) {
                if (confirm("检测到环境不一致（链已重置）。\n\n点击确定将自动重置本地状态，然后您可以重新初始化。")) {
                    localStorage.removeItem("blinkpet_food_mint");
                    localStorage.removeItem("blinkpet_food_mint_owner");
                    setMintAddress("");
                    onMintSet(null);
                    // No reload needed, React state update will switch UI to "Init" mode
                }
            } else {
                alert("领取失败：" + msg);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleInitConfig = async () => {
        if (!publicKey || !activeMint) return;
        setLoading(true);
        try {
            await initConfig(activeMint, publicKey);
            alert("合约配置已初始化");
        } catch (e) {
            console.error(e);
            alert("绑定失败");
        } finally {
            setLoading(false);
        }
    };

    const forceReset = () => {
        if (confirm("确定要强制重置本地配置吗？\n\n注意：这不会清除链上数据，但可以解决本地缓存与链上状态不一致的问题。")) {
            localStorage.removeItem("blinkpet_food_mint");
            localStorage.removeItem("blinkpet_food_mint_owner");
            setMintAddress("");
            onMintSet(null);
            alert("本地缓存已清除，请刷新页面");
            window.location.reload();
        }
    };

    if (!publicKey) return null;

    return (
        <div className="card-glass p-5 space-y-4 bg-white/50">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">🛠️ 本地测试工具</h3>
                </div>
                {isConfigured && <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded">Environment Ready</span>}
            </div>

            <div className="space-y-3 pt-2">
                {/* Case 1: Config Initialized (Normal Mode) */}
                {isConfigured ? (
                    <div className="space-y-3">
                        <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded">
                            <div className="flex justify-between mb-1">
                                <span>当前环境:</span>
                                <span className="font-bold">已锁定链上配置</span>
                            </div>
                            <div className="truncate font-mono text-[10px] text-gray-400">
                                Token: {configMint?.toBase58()}
                            </div>
                        </div>
                        
                        <button onClick={mintToUser} className="btn-primary w-full text-sm py-3 shadow-md" disabled={loading}>
                            🎁 领取 100 $FOOD 测试币
                        </button>
                        
                        <button onClick={airdropSol} className="btn-muted w-full text-xs py-2" disabled={loading}>
                            💰 空投 SOL (Gas Fee)
                        </button>
                        
                        <div className="text-[10px] text-center text-gray-400 pt-2 flex flex-col gap-2">
                            <button onClick={forceReset} className="text-gray-400 hover:text-gray-600 underline">
                                重置本地缓存
                            </button>
                        </div>
                    </div>
                ) : (
                    /* Case 2: Not Configured (Setup Mode) */
                    <div className="space-y-3">
                        <div className="p-3 bg-blue-50 text-blue-700 text-xs rounded-lg border border-blue-100">
                            👋 欢迎! 请先初始化测试环境。
                        </div>
                        
                        {!activeMint ? (
                             <button onClick={createMint} className="btn-secondary w-full text-sm py-3" disabled={loading}>
                                🚀 一键初始化 (创建代币)
                            </button>
                        ) : (
                            <div className="space-y-2">
                                <div className="text-xs text-gray-500 text-center">代币已创建，待绑定合约</div>
                                <button onClick={handleInitConfig} className="btn-warning w-full text-sm py-3" disabled={loading}>
                                    ⚙️ 绑定合约配置
                                </button>
                            </div>
                        )}
                        
                        <button onClick={airdropSol} className="btn-muted w-full text-xs py-2" disabled={loading}>
                            💰 空投 SOL
                        </button>

                         <div className="text-[10px] text-center text-gray-400 pt-2">
                            <button onClick={forceReset} className="text-red-400 hover:text-red-600 underline">
                                强制重置本地缓存
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
