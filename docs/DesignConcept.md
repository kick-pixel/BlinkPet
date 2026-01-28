# Solana Hackathon Project: BlinkPet (虚拟宠物) — MVP 版

## 0. MVP 范围与约束 (Scope & Constraints)

**本次仅做 MVP（必须实现）**
1. **Minting (领养)**: 支付少量 SOL 铸造像素蛋。
2. **Hatch (孵化)**: 通过“点击抚摸”多次孵化。
3. **Care (养成)**: 维护饥饿 / 清洁 / 心情三项状态。
4. **$FOOD 代币**: Feed 操作必须消耗 $FOOD。
5. **AI 宠物形象**: 生成像素狗狗形象（固定为不同品种），并**上链保存素材**，前端可展示。

**明确不做（MVP 非目标）**
- PvP、社交裂变、排行榜、复杂经济。
- 复杂 AI 叙事与互动文案。
- 高级装饰、稀有配饰与交易市场。

---

## 1. 项目简介 (Project Overview)

**项目名称**: BlinkPet (暂定名)
**赛道**: 消费与娱乐应用 (Consumer & Entertainment)
**一句话介绍**:
BlinkPet 是一款复刻 Tamagotchi 的链上像素宠物游戏。用户在 X 时间线内完成领养、孵化、喂养与清洁。宠物固定为不同品种的狗狗，形象由 AI 生成并以像素素材上链保存，前端可直接渲染展示。

---

## 2. MVP 核心功能 (Core Features)

### 2.1 领养 (Minting)
- 用户支付少量 SOL 领养像素狗狗蛋。
- 链上创建 Pet 账户并初始化状态。
- 领养时确定狗狗品种（可选：用户选择 / 随机抽取）。

### 2.2 孵化 (Hatch)
- 用户进行多次“抚摸”操作，累积 Hatch 进度。
- 达到阈值后进入 Baby 形态。

### 2.3 养成 (Care)
- **Hunger**: 随时间增加，需喂食。
- **Hygiene**: 随时间产生“poop”，需清理。
- **Happiness**: 抚摸提升，过低时拒绝进食。

**状态更新规则**
- 无链上定时器，交互时通过 `current_time - last_update_time` 结算。
- 每次结算设上限，避免长时间离线导致直接死亡。

---

## 3. $FOOD 代币设计（MVP 简化版）

**目标**: 让 Feed 操作与代币绑定，形成最小经济闭环。

**设计方案**
- **代币类型**: SPL Token（可用固定小数位）。
- **获取方式**:
  - Mint 领养时空投固定 $FOOD（保证可完成首次喂食）。
  - 可额外设置 Faucet（MVP 可选）。
- **消耗方式**:
  - Feed 操作消耗固定数量 $FOOD。

**MVP 不做**
- Swap / 流动性 / 复杂经济。

---

## 4. AI 狗狗形象生成与上链存储

### 4.1 生成思路
- 使用离线或服务端 AI 生成像素狗狗图像（固定为狗狗品种）。
- 统一尺寸（推荐 32x32），统一调色板（推荐 8-16 色）。
- 生成结果量化为像素矩阵，保证可复现与可上链。
- 推荐使用预设品种清单（如 6-10 种），便于稀有度与展示控制。

### 4.2 生成流程（建议）
1. **Prompt 模板**：`pixel art dog, {breed}, {color}, idle pose, 32x32`。
2. **风格一致性**：固定背景透明、固定调色板范围。
3. **像素量化**：将输出图像下采样到 32x32，并映射到有限调色板。
4. **去噪/修边**：自动修正孤立像素，保证轮廓干净。
5. **导出数据**：输出 `palette + pixels` 数据用于上链。

### 4.3 动画素材生成（动起来的基础）
**MVP 推荐**：为每只狗狗生成 2-4 帧的轻量动画。
- **Idle 两帧**：轻微上下浮动或尾巴摆动。
- **Happy 两帧**：眨眼或摇头。

**为什么只做 2-4 帧**
- 32x32 像素每帧 1024 字节，4 帧约 4KB。
- 体积可控，依然满足“素材上链”。

### 4.4 上链存储格式（重点）
**要求：素材上链保存**，因此不存 PNG 文件，而存**像素素材数据**。

**建议格式（占用低、可复现）**
- `palette`: 固定 8/16 色调色板，每色 3 字节 (RGB)。
- `pixels`: 32x32 像素索引，1 字节/像素（共 1024 字节）。
- 可选 `rle` 压缩降低空间。

**支持动画的扩展格式**
- `frame_count`: 帧数（2-4）。
- `frame_pixels`: 多帧像素索引数组（或 RLE 压缩）。
- 或使用 `base_frame + diff_frames`（只存变化像素）。

**示例容量**
- palette 48 字节 + pixels 1024 字节 + header ≈ 1.2KB
- 可单独存入 `PetArt` 账户，避免 Pet 账户过大。

### 4.5 前端渲染与动画（动起来）
**渲染方式**
- 前端读取链上 `palette + pixels`。
- 使用 `<canvas>` 根据像素索引绘制（性能最好）。

**动画方式（MVP 推荐）**
- 直接轮播帧数据：`requestAnimationFrame` 或 `setInterval`。
- 帧率控制在 6-8 FPS，避免闪烁。
- Idle 状态循环帧；Happy / Sad 可切换不同帧组。

**轻量补充动画（不增加链上成本）**
- 使用 CSS/Canvas 变换制造“呼吸/跳动”。
- 眨眼可以用前端遮罩层简单覆盖眼睛区域。

---

## 5. 技术架构 (Technical Architecture)

### 5.1 组件划分
- **Solana Program (Anchor)**: Pet 状态逻辑 + $FOOD 代币 CPI。
- **AI 生成服务 (Off-chain)**: 生成像素图 → 量化 → 提交上链。
- **前端**: 读取链上数据并渲染像素宠物。

### 5.2 主要链上账户

```rust
pub struct Pet {
    pub owner: Pubkey,
    pub birth_time: i64,
    pub last_update_time: i64,
    pub hunger: u8,      // 0-100
    pub happiness: u8,   // 0-100
    pub hygiene: u8,     // 0-100
    pub poop_count: u8,
    pub stage: u8,       // 0 egg / 1 baby / 2 adult
    pub hatch_progress: u8,
    pub breed_id: u8,    // 狗狗品种
    pub art_account: Pubkey, // 指向 PetArt
}

pub struct PetArt {
    pub owner: Pubkey,
    pub width: u8,        // 32
    pub height: u8,       // 32
    pub palette_len: u8,  // 8 or 16
    pub palette: [u8; 48],
    pub frame_count: u8,  // 1-4
    pub pixels: [u8; 1024 * 4], // 多帧连续存储 (MVP 固定上限)
}
```

---

## 6. MVP 用户流程 (User Flow)

1. 用户点击 Mint → 钱包签名 → 创建 Pet + PetArt（包含 breed_id）。
2. AI 服务生成像素狗狗 → 写入 PetArt。
3. 用户多次 Pet 操作 → Hatch 达成 → 状态更新。
4. Feed 操作消耗 $FOOD，提升 Hunger。
5. 前端读取 PetArt 渲染像素狗狗展示。

---

## 7. MVP 交付清单 (Deliverables)

- ✅ 链上合约：Mint / Hatch / Feed / Clean。
- ✅ SPL $FOOD 代币集成。
- ✅ AI 像素生成 + 上链保存。
- ✅ 前端渲染像素狗狗 + 简单动画。

---

## 8. 风险与对策 (Risks & Mitigations)

- **链上存储成本过高** → 使用低分辨率 + 调色板 + 索引压缩。
- **AI 生成不稳定** → 预生成宠物素材池供选择。
- **交互频繁导致费用高** → 限制交互频率或将多次操作合并。
