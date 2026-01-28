import { useCallback, useEffect, useMemo, useState } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { Program, AnchorProvider, web3 } from "@project-serum/anchor";
import { PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { findProgramAddressSync } from "@project-serum/anchor/dist/cjs/utils/pubkey";
import * as token from "@solana/spl-token";
import { config } from "../config";
import { PetGenData } from "../types";

// --- IDL 定义 (简化版) ---
import { IDL } from "../config/idl";

/*
 * Remvoed inline IDL definition
 */

// 程序 ID 从配置读取
const PROGRAM_ID = config.solana.programId;

// 辅助函数：统一处理交易错误
const handleTransactionError = (e: any) => {
    console.error("Transaction Error:", e);
    
    // 检查是否为合约未部署错误
    const msg = e?.message || JSON.stringify(e);
    if (msg.includes("Attempt to load a program that does not exist") || 
        msg.includes("ProgramAccountNotFound") ||
        e?.error?.message?.includes("Attempt to load a program that does not exist")) {
        alert("❌ 合约未部署或网络错误！\n\n原因：无法在当前网络找到智能合约。\n\n解决方法：\n1. 请确保本地验证者 (solana-test-validator) 正在运行。\n2. 请运行 'anchor deploy' 重新部署合约。\n3. 检查钱包是否连接到了 Localhost:8899。");
        return;
    }

    if (e.message === "INSUFFICIENT_FUNDS") {
        alert(`❌ 喂食代币余额不足。\n\n请在页面下方点击"领取测试币"按钮获取测试用的 $FOOD 代币。`);
        return;
    }

    // 默认错误提示
    alert("❌ 交易失败\n\n" + (e.message || "未知错误"));
};

export function useBlinkPet() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const marker = "__blinkpetLogged";
    if ((window as any)[marker]) return;
    (window as any)[marker] = true;
    console.log("[blinkpet] programId:", PROGRAM_ID.toBase58());
    console.log(
      "[blinkpet] rpcUrl:",
      config.solana.rpcUrl,
      "network:",
      config.solana.network,
    );
    console.log(
      "[blinkpet] env programId:",
      process.env.NEXT_PUBLIC_PROGRAM_ID,
    );
  }, []);

  const provider = useMemo(() => {
    if (!wallet) return null;
    return new AnchorProvider(connection, wallet, {
      preflightCommitment: "processed",
    });
  }, [connection, wallet]);

  const program = useMemo(() => {
    if (!provider) return null;
    return new Program(IDL, PROGRAM_ID, provider);
  }, [provider]);

  const [configAccount, setConfigAccount] = useState<any>(null);
  const [petAccount, setPetAccount] = useState<any>(null);
  const [petArt, setPetArt] = useState<PetGenData | null>(null);
  const [foodBalance, setFoodBalance] = useState<number>(0);

  // 确保当前钱包的喂食代币 ATA 存在，不存在则创建
  const ensureUserAta = useCallback(
    async (mint: PublicKey) => {
      if (!wallet || !provider) return null;
      const ata = await token.getAssociatedTokenAddress(mint, wallet.publicKey);
      const info = await provider.connection.getAccountInfo(ata);
      if (!info) {
        const ix = token.createAssociatedTokenAccountInstruction(
          wallet.publicKey, // payer
          ata, // ata
          wallet.publicKey, // owner
          mint,
        );
        const tx = new Transaction().add(ix);
        await provider.sendAndConfirm(tx, []);
      }
      return ata;
    },
    [provider, wallet],
  );

  const updateBalance = useCallback(async () => {
    if (!wallet || !connection || !configAccount) return;
    const mint = configAccount.foodMint ?? configAccount.food_mint;
    if (!mint) return;
    try {
      const ata = await token.getAssociatedTokenAddress(mint, wallet.publicKey);
      const balance = await connection.getTokenAccountBalance(ata);
      setFoodBalance(balance.value.uiAmount || 0);
    } catch (e) {
      setFoodBalance(0);
    }
  }, [wallet, connection, configAccount]);

  useEffect(() => {
    updateBalance();
  }, [updateBalance]);

  const getPetPDA = (owner: PublicKey) => {
    return findProgramAddressSync(
      [Buffer.from("pet"), owner.toBuffer()],
      PROGRAM_ID,
    )[0];
  };

  const getArtPDA = (petPda: PublicKey) => {
    return findProgramAddressSync(
      [Buffer.from("art"), petPda.toBuffer()],
      PROGRAM_ID,
    )[0];
  };

  const getConfigPDA = () => {
    return findProgramAddressSync([Buffer.from("config")], PROGRAM_ID)[0];
  };

  const decodePetArt = (artAccount: any): PetGenData | null => {
    if (!artAccount) return null;
    const width = Number(artAccount.width);
    const height = Number(artAccount.height);
    const frameCount = Number(artAccount.frameCount ?? artAccount.frame_count);
    if (!width || !height || !frameCount) return null;

    const paletteFlat = Array.from(artAccount.palette ?? []);
    const palette: number[][] = [];
    for (let i = 0; i < paletteFlat.length; i += 3) {
      const r = paletteFlat[i];
      const g = paletteFlat[i + 1];
      const b = paletteFlat[i + 2];
      if (r === undefined || g === undefined || b === undefined) break;
      palette.push([r, g, b]);
    }

    const totalPixels = width * height * frameCount;
    const pixelsFlat = Array.from(artAccount.pixels ?? []).slice(
      0,
      totalPixels,
    );
    const frames: number[][] = [];
    for (let f = 0; f < frameCount; f++) {
      const start = f * width * height;
      frames.push(pixelsFlat.slice(start, start + width * height));
    }

    return {
      width,
      height,
      palette,
      frameCount,
      frames,
    };
  };

  const fetchConfig = useCallback(async () => {
    if (!program) return null;
    try {
      const pda = getConfigPDA();
      const account = await program.account.config.fetch(pda);
      setConfigAccount(account);
      return account;
    } catch (e) {
      setConfigAccount(null);
      return null;
    }
  }, [program]);

  const fetchPet = useCallback(async () => {
    if (!program || !wallet) return;
    try {
      const pda = getPetPDA(wallet.publicKey);
      const account = await program.account.pet.fetch(pda);
      setPetAccount(account);

      const artSet = account.artSet ?? account.art_set;
      if (artSet) {
        const artPda = getArtPDA(pda);
        const artAccount = await program.account.petArt.fetch(artPda);
        setPetArt(decodePetArt(artAccount));
      } else {
        setPetArt(null);
      }
    } catch (e) {
      console.log("未找到宠物账户", e);
      setPetAccount(null);
      setPetArt(null);
    }
  }, [program, wallet]);

  useEffect(() => {
    if (program) {
      fetchConfig();
    }
  }, [program, fetchConfig]);

  /**
   * 铸造新宠物
   * @returns {Promise<{petPda: PublicKey, artPda: PublicKey}>}
   */
  const mintPet = async () => {
    if (!program || !wallet) return;
    try {
      const configPda = getConfigPDA();
      const configAccountLocal = configAccount ?? (await fetchConfig());
      if (!configAccountLocal) {
        alert("Config 未初始化，请先设置 $FOOD Mint");
        return;
      }

      const petPda = getPetPDA(wallet.publicKey);
      const artPda = getArtPDA(petPda);

      await program.methods
        .mintPet()
        .accounts({
          owner: wallet.publicKey,
          pet: petPda,
          petArt: artPda,
          config: configPda,
          treasury: configAccountLocal.treasury,
          systemProgram: SystemProgram.programId,
          rent: web3.SYSVAR_RENT_PUBKEY,
        })
        .rpc();

      await fetchPet();
      return { petPda, artPda };
    } catch (err) {
      handleTransactionError(err);
      throw err;
    }
  };

  /**
   * 上传艺术数据 (AI Generated Data -> Chain)
   */
  const uploadArt = async (petPda: PublicKey, artPda: PublicKey, data: any) => {
    if (!program || !wallet) return;

    try {
      console.log("开始上传艺术数据...");

      // 1. 打平帧数据为一维数组
      let allPixels: number[] = [];
      data.frames.forEach((frame: number[]) => {
        allPixels = allPixels.concat(frame);
      });

      // 转换调色板
      let flatPalette: number[] = [];
      data.palette.forEach((color: number[]) => {
        flatPalette = flatPalette.concat(color);
      });
      while (flatPalette.length < 48) flatPalette.push(0);

      // 2. 初始化艺术账户
      await program.methods
        .initArt({
          width: data.width,
          height: data.height,
          paletteLen: 16,
          frameCount: data.frameCount,
          palette: flatPalette,
        })
        .accounts({
          owner: wallet.publicKey,
          pet: petPda,
          petArt: artPda,
        })
        .rpc();
      console.log("艺术账户初始化完成");

      // 3. 分片写入
      const CHUNK_SIZE = 800; // 适当调整，避免超出 transaction 限制
      let offset = 0;

      while (offset < allPixels.length) {
        const chunk = allPixels.slice(offset, offset + CHUNK_SIZE);
        await program.methods
          .writeChunk(offset, Buffer.from(chunk))
          .accounts({
            owner: wallet.publicKey,
            pet: petPda,
            petArt: artPda,
          })
          .rpc();

        offset += chunk.length;
        console.log(`写入进度: ${offset}/${allPixels.length}`);
      }

      // 4. 完成写入
      await program.methods
        .finalizeArt()
        .accounts({
          owner: wallet.publicKey,
          pet: petPda,
          petArt: artPda,
        })
        .rpc();

      console.log("艺术数据上传完成！");
      alert("宠物形象已成功上链！");
    } catch (e) {
      handleTransactionError(e);
    }
  };

  /**
   * 互动 (Pet/Hatch)
   */
  const interact = async () => {
    if (!program || !wallet || !petAccount) return;
    try {
      const petPda = getPetPDA(wallet.publicKey);
      await program.methods
        .interact()
        .accounts({
          owner: wallet.publicKey,
          pet: petPda,
        })
        .rpc();
      await fetchPet();
    } catch (e) {
      handleTransactionError(e);
    }
  };

  /**
   * 清洁 (Clean)
   */
  const clean = async () => {
    if (!program || !wallet || !petAccount) return;
    try {
      const petPda = getPetPDA(wallet.publicKey);
      await program.methods
        .clean()
        .accounts({
          owner: wallet.publicKey,
          pet: petPda,
        })
        .rpc();
      await fetchPet();
    } catch (e) {
      handleTransactionError(e);
    }
  };

  /**
   * 喂食 (Feed)
   * 自动创建关联代币账户（ATA），需要喂食代币
   */
  const feed = async (foodMint: PublicKey) => {
    if (!program || !wallet || !petAccount) return;
    try {
      const petPda = getPetPDA(wallet.publicKey);
      const configPda = getConfigPDA();
      const configAccountLocal = configAccount ?? (await fetchConfig());
      const configFoodMint =
        configAccountLocal?.foodMint ?? configAccountLocal?.food_mint;
      const mintToUse = configFoodMint ?? foodMint;

      if (!mintToUse) {
        alert("未找到喂食代币，请先初始化配置");
        return;
      }

      const userFoodAccount = await ensureUserAta(mintToUse);
      if (!userFoodAccount) {
        alert("创建喂食代币账户失败，请重试");
        return;
      }

      // Check balance
      try {
        const balanceInfo =
          await connection.getTokenAccountBalance(userFoodAccount);
        if ((balanceInfo.value.uiAmount || 0) < 1) {
          throw new Error("INSUFFICIENT_FUNDS");
        }
      } catch (e: any) {
        if (e.message === "INSUFFICIENT_FUNDS") {
          throw e;
        }
        // If account exists but has no balance, it might throw or return 0.
        console.log("Check balance failed", e);
        // Assume 0 if check fails
        throw new Error("INSUFFICIENT_FUNDS");
      }

      await program.methods
        .feed()
        .accounts({
          owner: wallet.publicKey,
          pet: petPda,
          config: configPda,
          foodMint: mintToUse,
          userFoodAccount: userFoodAccount,
          tokenProgram: token.TOKEN_PROGRAM_ID,
        })
        .rpc();

      await fetchPet();
      await updateBalance();
      alert("喂食成功！（消耗 1 代币）");
    } catch (e: any) {
      handleTransactionError(e);
    }
  };

  return {
    program,
    configAccount,
    petAccount,
    petArt,
    foodBalance,
    updateBalance,
    fetchConfig,
    initConfig: async (foodMint: PublicKey, treasury: PublicKey) => {
      if (!program || !wallet) return;
      try {
        const configPda = getConfigPDA();
        await program.methods
          .initConfig()
          .accounts({
            authority: wallet.publicKey,
            config: configPda,
            foodMint: foodMint,
            treasury: treasury,
            systemProgram: SystemProgram.programId,
          })
          .rpc();
        await fetchConfig();
      } catch (e) {
        handleTransactionError(e);
      }
    },
    fetchPet,
    mintPet,
    uploadArt,
    interact,
    clean,
    feed,
  };
}
