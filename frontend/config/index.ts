import { PublicKey } from "@solana/web3.js";

// --- 类型定义 ---
export type ClusterType = 'localnet' | 'devnet' | 'mainnet-beta';

interface AppConfig {
    solana: {
        network: ClusterType;
        rpcUrl: string;
        programId: PublicKey;
    };
    ai: {
        model: string;
        temperature: number;
        systemPrompt?: string;
    };
    app: {
        debug: boolean;
    };
}

// --- 默认配置 ---
const DEFAULT_PROGRAM_ID = "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS"; // Anchor Test Default


// --- 环境变量解析 ---
// NOTE: In Next.js client bundles, only direct NEXT_PUBLIC_* accesses are inlined.
const NEXT_PUBLIC_PROGRAM_ID = process.env.NEXT_PUBLIC_PROGRAM_ID;
const NEXT_PUBLIC_RPC_URL = process.env.NEXT_PUBLIC_RPC_URL;
const NEXT_PUBLIC_SOLANA_NETWORK = process.env.NEXT_PUBLIC_SOLANA_NETWORK;
const NEXT_PUBLIC_DEBUG = process.env.NEXT_PUBLIC_DEBUG;

const getEnv = (key: string, def: string) => (process.env[key] || def).trim();
const PROGRAM_ID_STR = (NEXT_PUBLIC_PROGRAM_ID || DEFAULT_PROGRAM_ID).trim();

export const config: AppConfig = {
    solana: {
        network: ((NEXT_PUBLIC_SOLANA_NETWORK || "localnet") as ClusterType),
        rpcUrl: (NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8899").trim(),
        programId: new PublicKey(PROGRAM_ID_STR),
    },
    ai: {
        // AI 参数仅在服务端有效，但为了统一管理放在这里(注意：Client端无法读取非NEXT_PUBLIC前缀变量，除非通过API透传)
        model: getEnv("OPENAI_MODEL", "gpt-4o"),
        temperature: parseFloat(getEnv("AI_TEMPERATURE", "0.7")),
    },
    app: {
        debug: (NEXT_PUBLIC_DEBUG ?? "true") === "true",
    }
};


/**
 * 获取当前网络对应的 Explorer 链接
 */
export const getExplorerUrl = (txHash: string) => {
    const cluster = config.solana.network;
    let suffix = "";
    if (cluster === 'localnet') suffix = "?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899";
    else if (cluster === 'devnet') suffix = "?cluster=devnet";

    return `https://explorer.solana.com/tx/${txHash}${suffix}`;
};
