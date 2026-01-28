# BlinkPet MVP 详细设计文档（实施版本）

> **状态**: 已作为最终实施参考更新。
> **目标**: 描述已实现的链上像素宠物系统的技术细节。

---

## 1. 系统架构 (Implemented Architecture)

### 1.1 组件划分
- **Solana Program (Anchor)**：
  - 负责 `Pet` 状态维护 (Hunger, Happiness, etc.)。
  - 负责 `PetArt` 大数据块的分片存储与组装。
- **BlinkPet App (Next.js)**：
  - **Frontend**: 用户交互界面，包含 PixelCanvas 渲染器、钱包连接器。
  - **Config Module**: 集中管理环境配置 (`localnet`/`devnet`)。
  - **API Routes**: `/api/ai/generate` 作为 AI 代理，处理 Prompt 并返回标准化的 JSON 像素数据。

### 1.2 核心数据流 (Mint & Upload)
1.  **Generate**: 用户输入提示词 -> Next.js API (调用 OpenAI/Mock) -> 返回 JSON (Width, Palette, Frames)。
2.  **Mint**: 用户前端发起 `MintPet` 交易 -> 链上初始化 `Pet` 和 `PetArt` (占位)。
3.  **Upload (Chunking)**: 
    - 前端将像素数据 (Frames + Palette) 展平为字节数组。
    - 按 `800 bytes` 切片。
    - 循环发送 `WriteChunk` 交易上链。
4.  **Finalize**: 发送 `FinalizeArt` -> 链上标记 `art_set = true` -> 宠物可见。

---

## 2. 链上合约设计 (已实现)

### 2.1 账户结构 (Account Structures)

**Pet Account** (状态与元数据)
```rust
pub struct Pet {
    pub owner: Pubkey,
    pub art_account: Pubkey,   // 指向存储艺术数据的账户
    pub birth_time: i64,
    pub last_update_time: i64,
    
    // 状态值 (0-100)
    pub hunger: u8,
    pub happiness: u8,
    pub hygiene: u8,
    
    // 进化与显示
    pub stage: u8,          // 0:Egg, 1:Born
    pub art_set: bool,      // 是否已完成图像上传
    // ... 其他辅助字段
}
```

**PetArt Account** (大容量存储)
```rust
pub struct PetArt {
    pub width: u8,          // 32
    pub height: u8,         // 32
    pub palette: [u8; 48],  // 16色 * 3 (RGB)
    pub frame_count: u8,
    pub write_offset: u16,  // 当前写入游标
    pub pixels: [u8; 4096], // 预分配的大数组 (支持 32x32x4帧)
}
```

**Config Account** (全局配置)
```rust
pub struct Config {
    pub authority: Pubkey,
    pub food_mint: Pubkey, // 固定 $FOOD Mint
    pub treasury: Pubkey,  // Mint 收款地址
    pub bump: u8,
}
```

### 2.2 PDA 路径
- **Pet**: `["pet", owner_pubkey]` (单用户单宠模式)
- **Art**: `["art", pet_pda_key]` (依附于 Pet)
- **Config**: `["config"]` (全局配置)

---

## 3. AI 生成服务 (API Route)

**Endpoint**: `/api/ai/generate`

已实现两种模式，通过 `useAI` 参数切换：
1.  **Mock Mode (Default)**:
    - 本地算法生成一个简单的像素狗图案。
    - 零成本，无需 API Key，适合开发测试。
2.  **OpenAI Mode**:
    - 调用 `gpt-4o` 或 `gpt-3.5-turbo`。
    - **System Prompt Engineering**: 强制模型输出严格的 JSON 格式，包含 palette 和 frames 索引数组。
    - **Prompt**: "Generate a 32x32 pixel dog..."

---

## 4. 前端实现细节

### 4.1 渲染器 (PixelCanvas.tsx)
- 使用 HTML5 `<canvas>`。
- 解析链上数据：`Frame[PixelIndex] -> Palette[ColorIndex] -> RGB`。
- 实现自动动画循环 (FPS 控制)。

### 4.2 配置管理 (Config)
- 文件: `frontend/config/index.ts`
- 功能: 根据 `NEXT_PUBLIC_SOLANA_NETWORK` 环境变量自动切换 RPC 节点和 Program ID，确保在 Localnet 和 Devnet 间平滑迁移。

---

## 5. 后续计划 (Phase 2)

当前 MVP 已完成核心闭环。下一步工作将集中在：
1.  **Solana Actions 适配**: 将现有的 Mint/Feed 等前端直接调用逻辑，封装为符合 Actions GET/POST 规范的 API 接口。
2.  **Twitter 集成**: 验证在 Twitter 信息流中的交互体验。
