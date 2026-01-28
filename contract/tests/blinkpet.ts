import * as anchor from "@project-serum/anchor";
import { Program } from "@project-serum/anchor";
import { Blinkpet } from "../target/types/blinkpet";
import { assert } from "chai";
import { createMint } from "@solana/spl-token";

describe("blinkpet", () => {
    // 配置客户端使用本地集群 (local cluster)
    anchor.setProvider(anchor.AnchorProvider.env());

    const program = anchor.workspace.Blinkpet as Program<Blinkpet>;
    const provider = anchor.getProvider();

    // PDA (程序派生地址) 和 Bump 种子
    let petPda = null;
    let petArtPda = null;
    let petBump = null;
    let artBump = null;
    let configPda = null;
    let configBump = null;
    let foodMint = null;

    before(async () => {
        // 0. 创建测试用 $FOOD Mint
        const payer = (provider.wallet as any).payer;
        foodMint = await createMint(
            provider.connection,
            payer,
            provider.wallet.publicKey,
            provider.wallet.publicKey,
            9
        );

        // 在测试开始前，计算所有需要的 PDA 地址
        // 1. Pet PDA: ["pet", owner_pubkey]
        const [pda, bump] = await anchor.web3.PublicKey.findProgramAddress(
            [Buffer.from("pet"), provider.wallet.publicKey.toBuffer()],
            program.programId
        );
        petPda = pda;
        petBump = bump;

        // 2. Art PDA: ["art", pet_pda]
        const [art, artB] = await anchor.web3.PublicKey.findProgramAddress(
            [Buffer.from("art"), pda.toBuffer()],
            program.programId
        );
        petArtPda = art;
        artBump = artB;

        // 3. Config PDA: ["config"]
        const [cfg, cfgB] = await anchor.web3.PublicKey.findProgramAddress(
            [Buffer.from("config")],
            program.programId
        );
        configPda = cfg;
        configBump = cfgB;
    });

    it("Initializes Config!", async () => {
        const tx = await program.methods
            .initConfig()
            .accounts({
                authority: provider.wallet.publicKey,
                config: configPda,
                foodMint: foodMint,
                treasury: provider.wallet.publicKey,
                systemProgram: anchor.web3.SystemProgram.programId,
            })
            .rpc();

        console.log("配置初始化交易签名 (Tx Signature):", tx);
    });

    it("Is initialized (Mint Pet)!", async () => {
        // 测试：铸造宠物
        // 应该初始化 Pet 账户和 PetArt 账户
        const tx = await program.methods
            .mintPet()
            .accounts({
                owner: provider.wallet.publicKey,
                pet: petPda,
                petArt: petArtPda,
                config: configPda,
                treasury: provider.wallet.publicKey,
                systemProgram: anchor.web3.SystemProgram.programId,
                rent: anchor.web3.SYSVAR_RENT_PUBKEY,
            })
            .rpc();

        console.log("铸造交易签名 (Tx Signature):", tx);

        // 验证：获取链上账户并检查数据
        const account = await program.account.pet.fetch(petPda);
        assert.equal(account.owner.toBase58(), provider.wallet.publicKey.toBase58());
        assert.equal(account.stage, 0); // 确认初始阶段为 0 (蛋)
        console.log("宠物铸造成功！当前阶段: Egg");
    });

    it("Interacts (Hatch)!", async () => {
        // 测试：孵化互动
        // 需要点击 5 次才能孵化
        console.log("开始孵化 (点击 5 次)...");

        for (let i = 0; i < 5; i++) {
            await program.methods
                .interact()
                .accounts({
                    owner: provider.wallet.publicKey,
                    pet: petPda,
                })
                .rpc();
        }

        // 验证：检查是否进入阶段 1 (Born)
        const account = await program.account.pet.fetch(petPda);
        assert.equal(account.stage, 1); // 1 = Born
        console.log("宠物孵化成功！当前阶段: Born (已出生)");
    });

    it("Initializes Art", async () => {
        // 测试：初始化艺术数据
        // 模拟一个全黑的调色板 (48字节)
        const palette = new Array(48).fill(0);

        await program.methods
            .initArt({
                width: 32,
                height: 32,
                paletteLen: 16,
                frameCount: 2,
                palette: palette
            })
            .accounts({
                owner: provider.wallet.publicKey,
                pet: petPda,
                petArt: petArtPda,
            })
            .rpc();

        // 验证：检查 Art 账户是否正确初始化宽度
        const artAccount = await program.account.petArt.fetch(petArtPda);
        assert.equal(artAccount.width, 32);
        console.log("艺术数据初始化成功。");
    });
});
