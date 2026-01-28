"use client";

import { useEffect, useMemo, useState } from "react";
import PixelCanvas from "../components/PixelCanvas";
import { useBlinkPet } from "../hooks/useBlinkPet";
import ClientWalletButton from "../components/ClientWalletButton";
import { useWallet } from "@solana/wallet-adapter-react";
import { DevTools } from "../components/DevTools";
import { PublicKey } from "@solana/web3.js";
import { PetGenData } from "../types";

export default function Home() {
    const COOLDOWN_FEED = 60;
    const COOLDOWN_CLEAN = 60;
    const COOLDOWN_PET = 10;

    const [petData, setPetData] = useState<PetGenData | null>(null);
    const [genLoading, setGenLoading] = useState(false);
    const [minting, setMinting] = useState(false);
    const [foodMint, setFoodMint] = useState<PublicKey | null>(null);
    const [nowTick, setNowTick] = useState(() => Math.floor(Date.now() / 1000));

    const { publicKey, connected } = useWallet();
    const { 
        configAccount, 
        petAccount, 
        petArt, 
        foodBalance, 
        fetchPet, 
        mintPet, 
        uploadArt, 
        interact, 
        clean, 
        feed, 
        initConfig 
    } = useBlinkPet();

    useEffect(() => {
        if (connected) {
            fetchPet();
        }
    }, [connected, fetchPet]);

    useEffect(() => {
        const configFoodMint = configAccount?.foodMint ?? configAccount?.food_mint;
        if (configFoodMint) {
            setFoodMint(configFoodMint);
        }
    }, [configAccount]);

    useEffect(() => {
        if (!petAccount) return;
        const timer = setInterval(() => {
            setNowTick(Math.floor(Date.now() / 1000));
        }, 1000);
        return () => clearInterval(timer);
    }, [petAccount]);

    const configFoodMint = configAccount?.foodMint ?? configAccount?.food_mint;
    const isConnected = connected && !!publicKey;
    const hasPet = !!petAccount;
    const isEgg = petAccount?.stage === 0;
    const hasFoodMint = !!(foodMint ?? configFoodMint);

    const feedCooldown = petAccount
        ? Math.max(0, COOLDOWN_FEED - (nowTick - petAccount.last_feed_time))
        : 0;
    const cleanCooldown = petAccount
        ? Math.max(0, COOLDOWN_CLEAN - (nowTick - petAccount.last_clean_time))
        : 0;
    const petCooldown = petAccount
        ? Math.max(0, COOLDOWN_PET - (nowTick - petAccount.last_pet_time))
        : 0;

    const displayArt = petArt ?? petData;

    const RANDOM_PROMPTS = [
        "A cute golden retriever puppy with big eyes",
        "A cool pixel cat wearing sunglasses",
        "A tiny blue dragon breathing fire",
        "A happy bunny jumping in grass",
        "A mysterious alien pet with three eyes",
        "A robotic dog with shiny metal armor",
        "A magical phoenix with glowing wings"
    ];

    const handleGenerate = async () => {
        const randomPrompt = RANDOM_PROMPTS[Math.floor(Math.random() * RANDOM_PROMPTS.length)];
        try {
            setGenLoading(true);
            const res = await fetch("/api/ai/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt: randomPrompt, useAI: true })
            });
            const data = await res.json();
            setPetData(data);
        } catch (e) {
            console.error("生成失败", e);
            alert("生成失败，请稍后重试");
        } finally {
            setGenLoading(false);
        }
    };

    const handleMint = async () => {
        if (!petData) return alert("请先生成宠物形象！");
        if (!isConnected) return alert("请先连接钱包");
        if (minting) return;

        try {
            setMinting(true);
            const result = await mintPet();
            if (!result) return;
            const { petPda, artPda } = result;
            await uploadArt(petPda, artPda, petData);
            await fetchPet();
        } catch (e) {
            console.error("铸造流程中断", e);
            alert("铸造失败，请检查余额或网络");
        } finally {
            setMinting(false);
        }
    };

    const handleFeed = () => {
        const mintToUse = configFoodMint ?? foodMint;
        if (!isConnected) return alert("请先连接钱包");
        if (!hasPet) return alert("请先铸造宠物");
        if (isEgg) return alert("蛋阶段不能喂食，先孵化");
        if (feedCooldown > 0) return alert(`喂食冷却中，还需 ${feedCooldown}s`);
        if (!mintToUse) return alert("请先在右侧初始化喂食代币");
        feed(mintToUse);
    };

    const handleInteract = () => {
        if (!isConnected) return alert("请先连接钱包");
        if (!hasPet) return alert("请先铸造宠物");
        if (petCooldown > 0) return alert(`互动冷却中，还需 ${petCooldown}s`);
        interact();
    };

    const handleClean = () => {
        if (!isConnected) return alert("请先连接钱包");
        if (!hasPet) return alert("请先铸造宠物");
        if (isEgg) return alert("蛋阶段不需要清洁");
        if (cleanCooldown > 0) return alert(`清洁冷却中，还需 ${cleanCooldown}s`);
        clean();
    };

    const statusLabels = useMemo(() => {
        const stageText = hasPet ? (isEgg ? "蛋 🥚" : "幼崽 🐶") : "未铸造";
        const configText = configAccount ? "已初始化" : "未初始化";
        return { stageText, configText };
    }, [configAccount, hasPet, isEgg]);

    const scrollToDevTools = () => {
        const el = document.getElementById("devtools-section");
        if (el) el.scrollIntoView({ behavior: "smooth" });
    };

    return (
        <main className="min-h-screen bg-gray-50 text-gray-900 font-sans">
            {/* Navbar */}
            <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <span className="text-2xl">👾</span>
                        <h1 className="text-xl font-bold tracking-tight text-gray-900">BlinkPet</h1>
                        <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">Beta</span>
                    </div>
                    
                    <div className="flex items-center gap-4">
                        {hasFoodMint && (
                            <div className="hidden md:flex items-center gap-2 bg-white border border-gray-200 px-3 py-1.5 rounded-full text-sm font-bold shadow-sm">
                                <span>🍖</span>
                                <span className={foodBalance > 0 ? "text-gray-700" : "text-red-500"}>
                                    {foodBalance} $FOOD
                                </span>
                            </div>
                        )}
                        <ClientWalletButton />
                    </div>
                </div>
            </header>

            <div className="max-w-7xl mx-auto px-6 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start">
                    
                    {/* Left Column: Main Stage */}
                    <div className="space-y-6">
                        
                        {/* Pet Display Card */}
                        <div className="card-glass rounded-3xl p-6 md:p-10 flex flex-col items-center justify-center min-h-[500px] relative overflow-hidden">
                            {/* Status Header */}
                            {hasPet && (
                                <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-10">
                                    <div className="bg-white/90 backdrop-blur px-4 py-2 rounded-2xl shadow-sm border border-gray-100 text-sm font-bold text-gray-600">
                                        {isEgg ? "🥚 孵化阶段" : "🐶 成长阶段"}
                                    </div>
                                </div>
                            )}

                            {/* Canvas Area */}
                            <div className="relative z-10 transform transition-transform duration-500 hover:scale-105">
                                {displayArt ? (
                                    <PixelCanvas palette={displayArt.palette} frames={displayArt.frames} scale={12} />
                                ) : (
                                    <div className="text-center space-y-6">
                                        <div className="w-32 h-32 bg-indigo-50 rounded-full mx-auto flex items-center justify-center text-6xl animate-bounce">
                                            🥚
                                        </div>
                                        <div>
                                            <h3 className="text-2xl font-bold text-gray-900 mb-2">还没有宠物</h3>
                                            <p className="text-gray-500 max-w-xs mx-auto">点击下方按钮，AI 将为你生成一只独一无二的像素宠物。</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Bottom Controls / Stats */}
                            <div className="w-full max-w-lg mt-12">
                                {hasPet ? (
                                    <div className="grid grid-cols-3 gap-6 bg-white/50 p-4 rounded-2xl border border-white/40">
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase">
                                                <span>饥饿</span>
                                                <span>{petAccount.hunger}%</span>
                                            </div>
                                            <div className="h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                                <div className="h-full bg-orange-500 transition-all duration-500" style={{ width: `${Math.min(100, petAccount.hunger)}%` }} />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase">
                                                <span>心情</span>
                                                <span>{petAccount.happiness}%</span>
                                            </div>
                                            <div className="h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                                <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.min(100, petAccount.happiness)}%` }} />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-xs font-bold text-gray-500 uppercase">
                                                <span>清洁</span>
                                                <span>{petAccount.hygiene}%</span>
                                            </div>
                                            <div className="h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                                <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${Math.min(100, petAccount.hygiene)}%` }} />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex gap-4">
                                        <button 
                                            onClick={handleGenerate} 
                                            disabled={genLoading}
                                            className="flex-1 btn-secondary py-4 text-lg shadow-sm"
                                        >
                                            {genLoading ? "✨ 生成中..." : "🎲 随机生成形象"}
                                        </button>
                                        {petData && (
                                            <button 
                                                onClick={handleMint}
                                                disabled={minting}
                                                className="flex-1 btn-primary py-4 text-lg"
                                            >
                                                {minting ? "铸造中..." : "🚀 铸造 (0.01 SOL)"}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Interaction Grid */}
                        {hasPet && (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <button 
                                    onClick={handleInteract}
                                    disabled={petCooldown > 0}
                                    className={`card-glass p-6 rounded-2xl flex flex-col items-center gap-3 transition-all hover:-translate-y-1 hover:shadow-lg ${petCooldown > 0 ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                                >
                                    <span className="text-4xl">{isEgg ? "🐣" : "👋"}</span>
                                    <span className="font-bold text-gray-700">{isEgg ? "孵化" : "互动"}</span>
                                    {petCooldown > 0 && <span className="text-xs text-gray-400 font-mono">{petCooldown}s</span>}
                                </button>

                                <button 
                                    onClick={handleFeed}
                                    disabled={isEgg || feedCooldown > 0}
                                    className={`card-glass p-6 rounded-2xl flex flex-col items-center gap-3 transition-all hover:-translate-y-1 hover:shadow-lg ${isEgg || feedCooldown > 0 ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                                >
                                    <span className="text-4xl">🍖</span>
                                    <span className="font-bold text-gray-700">喂食</span>
                                    {feedCooldown > 0 && <span className="text-xs text-gray-400 font-mono">{feedCooldown}s</span>}
                                </button>

                                <button 
                                    onClick={handleClean}
                                    disabled={isEgg || cleanCooldown > 0}
                                    className={`card-glass p-6 rounded-2xl flex flex-col items-center gap-3 transition-all hover:-translate-y-1 hover:shadow-lg ${isEgg || cleanCooldown > 0 ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                                >
                                    <span className="text-4xl">🚿</span>
                                    <span className="font-bold text-gray-700">清洁</span>
                                    {cleanCooldown > 0 && <span className="text-xs text-gray-400 font-mono">{cleanCooldown}s</span>}
                                </button>

                                <div className="card-glass p-6 rounded-2xl flex flex-col items-center gap-3 justify-center text-gray-400 border-dashed border-2 border-gray-200 bg-gray-50/50">
                                    <span className="text-4xl grayscale opacity-50">💤</span>
                                    <span className="font-medium">休息中</span>
                                </div>
                            </div>
                        )}
                        
                        {/* Warnings */}
                        {hasPet && foodBalance < 5 && (
                            <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 flex items-center gap-4 animate-float">
                                <div className="p-2 bg-orange-100 rounded-lg text-orange-600">⚠️</div>
                                <div className="flex-1">
                                    <h4 className="text-sm font-bold text-orange-800">代币余额不足</h4>
                                    <p className="text-xs text-orange-600">你需要 $FOOD 代币来喂养宠物。</p>
                                </div>
                                <button 
                                    onClick={scrollToDevTools}
                                    className="px-4 py-2 bg-white border border-orange-200 text-orange-700 text-xs font-bold rounded-lg hover:bg-orange-50 transition-colors"
                                >
                                    去领取
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Tools */}
                    <div className="space-y-6" id="devtools-section">
                        <div className="card-glass p-6 rounded-3xl">
                            <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                                <span>🛠️</span> 开发者工具
                            </h3>
                            <DevTools onMintSet={setFoodMint} configAccount={configAccount} initConfig={initConfig} />
                        </div>

                        {isConnected && (
                            <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl"></div>
                                <div className="relative z-10">
                                    <div className="text-xs text-slate-400 uppercase font-bold tracking-wider mb-2">当前连接</div>
                                    <div className="font-mono text-sm truncate mb-4 bg-slate-800/50 p-2 rounded-lg border border-slate-700">
                                        {publicKey?.toBase58()}
                                    </div>
                                    <div className="flex gap-2">
                                        <div className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-xs font-bold flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></div>
                                            Localnet
                                        </div>
                                        <div className="px-3 py-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg text-xs font-bold">
                                            Config: {statusLabels.configText}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </main>
    );
}

