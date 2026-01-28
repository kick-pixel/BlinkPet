# BlinkPet (虚拟宠物)

> **solana-hackathon-blinkpet**
>
> 一个运行在 Solana 链上的全功能像素电子宠物游戏。结合了 AI 生成艺术与 Solana Blinks 交互体验。

---

## 1. 项目愿景 (Why BlinkPet?)

**BlinkPet** 旨在探索 Web3 游戏的新范式：**“零摩擦交互”** 与 **“AI 原生资产”**。

1.  **社交化游戏体验 (Social-First Gaming)**:
    通过 **Solana Blinks** (Phase 2)，将游戏核心交互（领养、喂食、互动）直接嵌入 Twitter (X) 信息流。用户无需跳转网页，在推文卡片上即可完成链上操作。

2.  **AI 生成资产上链 (AI-Native On-Chain Assets)**:
    BlinkPet 引入 AI Agents，根据用户偏好实时生成独一无二的像素狗狗形象，并将**像素数据 (Pixel Layout)** 而非图片链接永久存储在 Solana 链上，实现了真正的“全链上生成与存储”。

3.  **极简的闭环经济**:
    通过 $FOOD 代币构建最小可行经济模型 (MVP)，演示代币在游戏循环中的实际消耗场景。

---

## 2. 核心功能 (MVP 已完成)

- **Mint (领养)**: 支付 0.01 SOL 铸造一只独一无二的宠物（Account）。
- **AI Art**: 一键随机生成 (Random Gen) 32x32 像素艺术,并分片存储至链上账户 `PetArt`。
- **Care (养成)**: 经典的 Tamagotchi 玩法——需关注饥饿度 (Hunger)、清洁度 (Hygiene) 和心情 (Happiness)。
- **Interact (交互)**: 喂食 (Feed)、清理 (Clean)、抚摸 (Pet) 均通过链上交易完成。
- **Render (渲染)**: 前端 Canvas 解析链上二进制像素数据进行渲染。
- **Local Dev Tools**: 内置强大的本地开发工具，支持一键环境初始化、状态重置和自动空投。

演示视频：https://www.bilibili.com/video/BV1GL67BqEzn/?vd_source=1a41aaf18179e52858f9cb0ffc7bc0cf
---

## 3. 快速开始 (Quick Start)

### 前置要求

- Node.js v18+
- Solana CLI 工具包 (用于本地测试)
- Anchor Framework

### 3.1 环境配置

1.  **复制配置文件**:

    ```bash
    cd frontend
    cp .env.example .env.local
    ```

2.  **配置参数**:
    编辑 `.env.local` 文件：
    - `NEXT_PUBLIC_SOLANA_NETWORK`: 设置为 `localnet` (本地开发)。
    - `OPENAI_API_KEY`: 填入你的 OpenAI Key (可选，未配置将使用 Mock 数据)。
    - `NEXT_PUBLIC_PROGRAM_ID`: 填入部署后的合约地址。

### 3.2 启动本地链 (Localnet)

1.  **启动 Validator**:
    ```bash
    solana-test-validator -r
    ```
    _(建议添加 `-r` 参数以在重启时重置状态，避免数据冲突)_
2.  **部署合约**:
    ```bash
    cd contract
    anchor build
    anchor deploy
    # 将输出的 Program ID 填入 frontend/.env.local 的 NEXT_PUBLIC_PROGRAM_ID
    ```

### 3.3 启动前端

```bash
cd frontend
npm install
npm run dev
```

打开浏览器访问 `http://localhost:3000`。

### 3.4 操作指南 (User Guide)

1.  **连接钱包 (关键)**:
    - 点击右上角 "Select Wallet"。
    - **推荐**: 选择 **"Local Persistent Wallet"**。
    - _说明：这是一个专门为本地开发设计的钱包，它会将密钥存储在浏览器本地，确保即使刷新页面，你的钱包地址也不会改变，完美解决本地开发中常见的“权限丢失”问题。_

2.  **初始化环境**:
    - 在页面右侧的 **"🛠️ 本地测试工具"** 面板中。
    - 点击 **"🚀 一键初始化 (创建代币)"**。
    - 系统将自动创建 $FOOD 代币并绑定到智能合约。

3.  **领取资源**:
    - 点击 **"🎁 领取 100 $FOOD 测试币"**。
    - 点击 **"💰 空投 SOL"** 获取 Gas 费。

4.  **开始游戏**:
    - 点击 **"🎲 随机生成形象"**，AI 将为你创造一只独一无二的宠物。
    - 点击 **"🚀 铸造 (0.01 SOL)"** 将宠物上链。
    - 宠物出生后为“蛋”形态，点击 **"🐣 孵化"** (需交互 5 次) 破壳。
    - 之后可进行 **喂食**、**清洁**、**互动** 等操作。

### 3.5 常见问题 (Troubleshooting)

**Q: 为什么提示 "Not Authority" 或 "Owner does not match"?**

> A: 这通常是因为你重启了本地链 (`solana-test-validator`)，但浏览器还记录着旧的代币地址。
> **解决方法**: 在右侧工具栏点击 **"重置本地缓存" (Reset Cache)** 按钮，然后重新点击“一键初始化”。

**Q: 为什么点击 Connect 没反应?**

> A: 确保你选择了 **"Local Persistent Wallet"**。部分浏览器扩展钱包在 Localhost 环境下可能不稳定。

---

## 4. 技术栈 (Tech Stack)

### 核心层 (Core)

- **Blockchain**: Solana
- **Smart Contract**: **Anchor Framework** (Rust) - 负责状态管理与艺术数据存储。

### 应用层 (Application)

- **Framework**: **Next.js 14** (React)
- **Styling**: **Tailwind CSS** + Glassmorphism UI (现代毛玻璃风格)
- **Wallet**:
  - Solana Wallet Adapter
  - **Custom Local Wallet**: 自研的本地持久化钱包适配器，优化开发体验。
- **AI**: OpenAI API (GPT-4o) 用于生成像素数据结构。

### 配置管理

- **Config**: 集中式配置管理 (`frontend/config/index.ts`)，支持多环境无缝切换。

---

## 5. 路线图 (Roadmap)

- [x] **Phase 1: Localnet MVP** (Completed)
  - [x] 合约开发 (Mint, Care, Art Storage)
  - [x] 前端交互闭环 (Mint -> Hatch -> Care)
  - [x] **UI 重构**: 现代化的 Dashboard 布局与视觉反馈
  - [x] **DX 优化**: 集成 Local Persistent Wallet 与自动化测试工具
  - [x] 多环境配置支持

- [ ] **Phase 2: Blinks Integration**
  - [ ] 实现 `actions.json` 路由规则。
  - [ ] 开发符合 Solana Actions 标准的 GET/POST 接口 (`/api/actions/mint`, `/api/actions/feed`)。
  - [ ] 对接 Dialect SDK 进行推特卡片渲染测试。
