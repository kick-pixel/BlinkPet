use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::token::{self, Burn, Mint, Token, TokenAccount};

declare_id!("86Mk1uqWvfHx7FanmBwAwB5mkqSGrXPQKeoCH8XxU8oZ");

// --- 常量定义 ---
pub const WIDTH: u8 = 32;          // 像素宽度
pub const HEIGHT: u8 = 32;         // 像素高度
pub const PALETTE_LEN: u8 = 16;    // 调色板长度 (16色)
pub const FRAME_COUNT_DEFAULT: u8 = 2; // 默认帧数
pub const HATCH_TAPS_REQUIRED: u8 = 5; // 孵化所需点击次数
pub const MINT_FEE_LAMPORTS: u64 = 10_000_000; // 0.01 SOL

// 速率常量 (每小时)
// 注意：为了演示方便，这里的逻辑可能在 update_pet_state 中被加速
pub const HUNGER_RATE_PER_HOUR: u8 = 5; 
pub const HYGIENE_RATE_PER_HOUR: u8 = 5;
pub const HAPPINESS_RATE_PER_HOUR: u8 = 5;
pub const POOP_THRESHOLD: u8 = 40; // 清洁度低于40时开始产生排泄物

// 冷却时间 (秒) - MVP 测试阶段数值较小
pub const COOLDOWN_FEED: i64 = 60;   // 喂食冷却
pub const COOLDOWN_CLEAN: i64 = 60;  // 清洁冷却
pub const COOLDOWN_PET: i64 = 10;    // 互动冷却

#[program]
pub mod blinkpet {
    use super::*;

    /// 初始化全局配置 (Config)
    /// 固定 $FOOD Mint 与铸造费用收款地址
    pub fn init_config(ctx: Context<InitConfig>) -> Result<()> {
        let config = &mut ctx.accounts.config;

        config.authority = ctx.accounts.authority.key();
        config.food_mint = ctx.accounts.food_mint.key();
        config.treasury = ctx.accounts.treasury.key();
        config.bump = ctx.bumps.config;

        msg!("Config initialized.");
        Ok(())
    }

    /// 铸造宠物 (Mint Pet)
    /// 初始化宠物账户和对应的艺术素材账户
    pub fn mint_pet(ctx: Context<MintPet>) -> Result<()> {
        let pet = &mut ctx.accounts.pet;
        let mut pet_art = ctx.accounts.pet_art.load_init()?;
        let clock = Clock::get()?;

        // 收取铸造费用 (0.01 SOL)
        let transfer_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.owner.to_account_info(),
                to: ctx.accounts.treasury.to_account_info(),
            },
        );
        system_program::transfer(transfer_ctx, MINT_FEE_LAMPORTS)?;

        // 初始化 Pet 账户数据
        pet.owner = ctx.accounts.owner.key();
        pet.art_account = ctx.accounts.pet_art.to_account_info().key();
        pet.birth_time = clock.unix_timestamp;
        pet.last_update_time = clock.unix_timestamp;
        pet.last_feed_time = 0; // 初始未喂食
        pet.last_clean_time = 0;
        pet.last_pet_time = 0;

        // 初始化状态 (蛋阶段)
        // 饥饿度: 0 (饱) -> 100 (饿)
        // 心情值: 100 (开心) -> 0 (伤心)
        // 清洁度: 100 (干净) -> 0 (脏)
        pet.hunger = 0; 
        pet.happiness = 100; 
        pet.hygiene = 100;
        pet.poop_count = 0;
        pet.stage = 0; // 0 表示蛋 (Egg)
        pet.hatch_progress = 0;
        pet.art_set = false; // 艺术数据尚未写入
        pet.bump = ctx.bumps.pet;

        // 初始化 PetArt 账户 (占位)
        pet_art.owner = ctx.accounts.owner.key();
        pet_art.width = WIDTH;
        pet_art.height = HEIGHT;
        pet_art.palette_len = PALETTE_LEN;
        pet_art.frame_count = FRAME_COUNT_DEFAULT;
        pet_art.bump = ctx.bumps.pet_art;
        pet_art.write_offset = 0;
        
        msg!("Pet minted! Type: Egg");
        Ok(())
    }

    /// 交互 (Interact)
    /// 处理孵化 (Hatch) 或普通互动 (Pet/抚摸)
    pub fn interact(ctx: Context<Interact>) -> Result<()> {
        let pet = &mut ctx.accounts.pet;
        let clock = Clock::get()?;
        
        // 1. 更新状态 (随时间自然衰减)
        update_pet_state(pet, clock.unix_timestamp);

        // 2. 根据阶段处理交互
        if pet.stage == 0 {
            // 蛋阶段：孵化逻辑
            if pet.hatch_progress < HATCH_TAPS_REQUIRED {
                pet.hatch_progress += 1;
                msg!("Hatch progress: {}/{}", pet.hatch_progress, HATCH_TAPS_REQUIRED);
                
                // 达到点击次数，破壳出生
                if pet.hatch_progress >= HATCH_TAPS_REQUIRED {
                    pet.stage = 1; // 进入 Born (出生) 阶段
                    pet.birth_time = clock.unix_timestamp;
                    pet.last_update_time = clock.unix_timestamp; // 孵化后重置衰减计时
                    msg!("Pet Hatched! Welcome to the world.");
                }
            }
        } else {
            // 宠物阶段：抚摸逻辑
            if clock.unix_timestamp - pet.last_pet_time < COOLDOWN_PET {
                return err!(ErrorCode::Cooldown);
            }
            
            // 抚摸增加心情值
            pet.happiness = (pet.happiness.saturating_add(10)).min(100);
            pet.last_pet_time = clock.unix_timestamp;
            msg!("Pet loved! Happiness: {}", pet.happiness);
        }

        Ok(())
    }

    /// 喂食 (Feed)
    /// 消耗用户 $FOOD 代币，降低宠物饥饿值
    pub fn feed(ctx: Context<Feed>) -> Result<()> {
        let pet = &mut ctx.accounts.pet;
        let clock = Clock::get()?;

        // 更新状态 (先结算衰减)
        update_pet_state(pet, clock.unix_timestamp);

        if pet.stage == 0 {
             return err!(ErrorCode::EggCannotEat); // 蛋无法进食
        }

        // 检查冷却
        if clock.unix_timestamp - pet.last_feed_time < COOLDOWN_FEED {
             return err!(ErrorCode::Cooldown);
        }

        // 销毁 (Burn) 代币逻辑
        let cpi_accounts = Burn {
            mint: ctx.accounts.food_mint.to_account_info(),
            from: ctx.accounts.user_food_account.to_account_info(),
            authority: ctx.accounts.owner.to_account_info(),
        };
        let burn_amount = pow10(ctx.accounts.food_mint.decimals)?;
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
        token::burn(cpi_ctx, burn_amount)?; // 销毁 1 个 $FOOD (按 decimals)

        // 降低饥饿值 (0 表示最饱)
        pet.hunger = pet.hunger.saturating_sub(30);
        
        pet.last_feed_time = clock.unix_timestamp;
        msg!("Fed pet! Hunger: {}", pet.hunger);
        Ok(())
    }

    /// 清洁 (Clean)
    /// 清理排泄物并恢复清洁度
    pub fn clean(ctx: Context<Clean>) -> Result<()> {
        let pet = &mut ctx.accounts.pet;
        let clock = Clock::get()?;

        update_pet_state(pet, clock.unix_timestamp);
        
        if pet.stage == 0 {
            return Ok(()); // 蛋不会脏
        }

        if clock.unix_timestamp - pet.last_clean_time < COOLDOWN_CLEAN {
             return err!(ErrorCode::Cooldown);
        }

        pet.poop_count = 0; // 清除排泄物
        pet.hygiene = 100;  // 恢复完全清洁
        pet.last_clean_time = clock.unix_timestamp;
        
        msg!("Cleaned! Hygiene: 100");
        Ok(())
    }

    // --- 艺术数据存储逻辑 ---

    /// 初始化艺术数据 (Init Art)
    /// 设置画布元数据 (宽、高、调色板等)
    pub fn init_art(ctx: Context<InitArt>, args: InitArtArgs) -> Result<()> {
        let mut pet_art = ctx.accounts.pet_art.load_mut()?;
        
        // 基础校验
        if args.width != WIDTH || args.height != HEIGHT {
            return err!(ErrorCode::InvalidDimensions);
        }
        if args.palette_len != PALETTE_LEN {
            return err!(ErrorCode::InvalidPaletteLen);
        }
        if args.palette.len() != 48 { // 16色 * 3通道 (RGB)
             return err!(ErrorCode::InvalidPalette);
        }
        if args.frame_count == 0 {
            return err!(ErrorCode::InvalidFrameCount);
        }
        let expected_size = (args.width as usize) * (args.height as usize) * (args.frame_count as usize);
        if expected_size > pet_art.pixels.len() {
            return err!(ErrorCode::FrameCountTooLarge);
        }

        pet_art.width = args.width;
        pet_art.height = args.height;
        pet_art.palette_len = args.palette_len;
        pet_art.palette = args.palette;
        pet_art.frame_count = args.frame_count;
        pet_art.write_offset = 0; // 重置写入游标

        msg!("Art initialized. Ready for chunks.");
        Ok(())
    }

    /// 写入数据分片 (Write Chunk)
    /// 分批写入像素数据，解决 Solana 交易大小限制
    pub fn write_chunk(ctx: Context<WriteChunk>, chunk_offset: u16, data: Vec<u8>) -> Result<()> {
        let mut pet_art = ctx.accounts.pet_art.load_mut()?;

        // 校验：必须顺序写入
        if chunk_offset != pet_art.write_offset {
            return err!(ErrorCode::InvalidOffset);
        }
        // 校验：防止溢出
        if (pet_art.write_offset as usize) + data.len() > pet_art.pixels.len() {
            return err!(ErrorCode::DataTooLarge);
        }

        // 复制数据到 pixels 数组
        let from = pet_art.write_offset as usize;
        let to = from + data.len();
        pet_art.pixels[from..to].copy_from_slice(&data);

        pet_art.write_offset += data.len() as u16;
        msg!("Chunk written. New offset: {}", pet_art.write_offset);
        Ok(())
    }

    /// 完成艺术数据写入 (Finalize Art)
    /// 标记艺术数据已就绪，宠物形象可以展示
    pub fn finalize_art(ctx: Context<FinalizeArt>) -> Result<()> {
        let pet = &mut ctx.accounts.pet;
        let pet_art = ctx.accounts.pet_art.load()?;

        // 校验：检查写入的数据量是否符合预期
        // 大小 = 宽 * 高 * 帧数
        let expected_size = (pet_art.width as usize) * (pet_art.height as usize) * (pet_art.frame_count as usize);

        if (pet_art.write_offset as usize) < expected_size {
             return err!(ErrorCode::IncompleteData);
        }

        pet.art_set = true; // 标记为已设置
        msg!("Art finalized! Pet is now visible.");
        Ok(())
    }
}

// --- 辅助函数 ---

/// 更新宠物状态 (状态衰减算法)
fn update_pet_state(pet: &mut Account<Pet>, now: i64) {
    if pet.stage == 0 { return; } // 蛋不会衰减

    let elapsed = now - pet.last_update_time;
    if elapsed <= 0 { return; }
    
    // MVP: 简单时间步长逻辑 (每300秒算一个周期)
    let time_unit = 300; // 5分钟
    let intervals = (elapsed / time_unit) as u64;

    if intervals > 0 {
        let delta = intervals.min(100) as u8;
        // 饥饿增加，清洁和心情减少
        pet.hunger = (pet.hunger.saturating_add(delta)).min(100);
        pet.hygiene = pet.hygiene.saturating_sub(delta);
        pet.happiness = pet.happiness.saturating_sub(delta);
        
        // 产生排泄物逻辑
        if pet.hygiene < POOP_THRESHOLD {
            if pet.poop_count < 3 {
                 pet.poop_count += 1;
            }
        }

        pet.last_update_time = now;
    }
}

fn pow10(decimals: u8) -> Result<u64> {
    let mut value: u64 = 1;
    for _ in 0..decimals {
        value = value.checked_mul(10).ok_or(ErrorCode::InvalidDecimals)?;
    }
    Ok(value)
}

// --- 数据结构 ---

#[account]
pub struct Pet {
    pub owner: Pubkey,
    pub art_account: Pubkey,
    pub birth_time: i64,
    pub last_update_time: i64,
    pub last_feed_time: i64,
    pub last_clean_time: i64,
    pub last_pet_time: i64,
    
    // 状态属性
    pub hunger: u8,         // 饥饿度
    pub happiness: u8,      // 心情值
    pub hygiene: u8,        // 清洁度
    pub poop_count: u8,     // 排泄物数量
    pub stage: u8,          // 阶段 (0:蛋, 1:宠物)
    pub hatch_progress: u8, // 孵化进度
    pub art_set: bool,      // 艺术数据是否就绪
    pub bump: u8,
}

#[account(zero_copy)]
#[repr(C)]
pub struct PetArt {
    pub owner: Pubkey,
    pub width: u8,
    pub height: u8,
    pub palette_len: u8,
    pub frame_count: u8,
    pub bump: u8,
    pub _pad0: u8,
    pub write_offset: u16, // 当前写入位置
    pub palette: [u8; 48], // 调色板 (R,G,B * 16)
    pub pixels: [u8; 4096], // 像素数据 (索引数组)
}

#[account]
pub struct Config {
    pub authority: Pubkey,
    pub food_mint: Pubkey,
    pub treasury: Pubkey,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct InitArtArgs {
    pub width: u8,
    pub height: u8,
    pub palette_len: u8,
    pub frame_count: u8,
    pub palette: [u8; 48],
}

// --- 指令上下文 (Contexts) ---

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + 32 + 32 + 32 + 8,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, Config>,

    pub food_mint: Account<'info, Mint>,

    #[account(mut)]
    pub treasury: SystemAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct MintPet<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        init,
        payer = owner,
        space = 8 + 200, // Pet 空间预估
        seeds = [b"pet", owner.key().as_ref()],
        bump
    )]
    pub pet: Account<'info, Pet>,

    #[account(
        init,
        payer = owner,
        space = 8 + 5000, // PetArt 空间 (4096 + overhead)
        seeds = [b"art", pet.key().as_ref()],
        bump
    )]
    pub pet_art: AccountLoader<'info, PetArt>,

    #[account(
        seeds = [b"config"],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        mut,
        constraint = treasury.key() == config.treasury
    )]
    pub treasury: SystemAccount<'info>,

    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct Interact<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"pet", owner.key().as_ref()],
        bump = pet.bump,
        has_one = owner,
    )]
    pub pet: Account<'info, Pet>,
}

#[derive(Accounts)]
pub struct Feed<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"pet", owner.key().as_ref()],
        bump = pet.bump,
        has_one = owner,
    )]
    pub pet: Account<'info, Pet>,

    #[account(
        seeds = [b"config"],
        bump = config.bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        mut,
        constraint = food_mint.key() == config.food_mint
    )]
    pub food_mint: Account<'info, Mint>,

    #[account(
        mut, 
        constraint = user_food_account.mint == food_mint.key(),
        constraint = user_food_account.owner == owner.key()
    )]
    pub user_food_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Clean<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"pet", owner.key().as_ref()],
        bump = pet.bump,
        has_one = owner,
    )]
    pub pet: Account<'info, Pet>,
}

#[derive(Accounts)]
pub struct InitArt<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"art", pet.key().as_ref()],
        bump,
        has_one = owner,
    )]
    pub pet_art: AccountLoader<'info, PetArt>,

    #[account(
        seeds = [b"pet", owner.key().as_ref()],
        bump = pet.bump,
        has_one = owner,
    )]
    pub pet: Account<'info, Pet>,
}

#[derive(Accounts)]
pub struct WriteChunk<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"art", pet.key().as_ref()],
        bump,
        has_one = owner,
    )]
    pub pet_art: AccountLoader<'info, PetArt>,

    #[account(
        seeds = [b"pet", owner.key().as_ref()],
        bump = pet.bump,
        has_one = owner,
    )]
    pub pet: Account<'info, Pet>,
}

#[derive(Accounts)]
pub struct FinalizeArt<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"art", pet.key().as_ref()],
        bump,
        has_one = owner,
    )]
    pub pet_art: AccountLoader<'info, PetArt>,

    #[account(
        mut,
        seeds = [b"pet", owner.key().as_ref()],
        bump = pet.bump,
        has_one = owner,
    )]
    pub pet: Account<'info, Pet>,
}

// --- 错误码定义 ---

#[error_code]
pub enum ErrorCode {
    #[msg("Action is on cooldown")]
    Cooldown, // 冷却中
    #[msg("Egg cannot eat")]
    EggCannotEat, // 蛋不能进食
    #[msg("Invalid dimensions")]
    InvalidDimensions, // 尺寸无效
    #[msg("Invalid palette")]
    InvalidPalette, // 调色板无效
    #[msg("Invalid palette length")]
    InvalidPaletteLen, // 调色板长度无效
    #[msg("Invalid frame count")]
    InvalidFrameCount, // 帧数无效
    #[msg("Frame count too large")]
    FrameCountTooLarge, // 帧数过大
    #[msg("Invalid write offset")]
    InvalidOffset, // 写入偏移量错误
    #[msg("Data exceeds capacity")]
    DataTooLarge, // 数据超出容量
    #[msg("Incomplete data for finalization")]
    IncompleteData, // 完结时数据不完整
    #[msg("Invalid mint decimals")]
    InvalidDecimals, // decimals 无效
}
