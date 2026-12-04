# CLAUDE.md — Mini Mall

## 项目概述

Mini Mall 是一个全栈单体微型电商项目，功能范围：

- 商品浏览：列表、详情、关键字搜索、分类筛选、分页
- 用户注册 / 登录 / 登出
- 购物车：加购、改数量、删除
- 下单与订单管理：模拟支付、取消、状态流转
- 心悦会员体系：按累计实付金额自动升级，后续订单享受折扣
- 后台管理：商品 / 分类 CRUD、全部订单与状态管理

详细架构设计见 [docs/architecture.md](docs/architecture.md)。修改架构决策时同步更新该文档。

## 当前进度

- [x] Next.js 16 脚手架、依赖安装、生产构建通过
- [x] TypeScript 严格模式、TailwindCSS 4 主题、Prisma 5 配置
- [x] Prisma Schema、初始迁移与种子数据（4 个分类 / 12 个商品 / 管理员与演示会员）
- [x] 商品模块：公开 API、首页（搜索/分类/分页）、详情页
- [x] 最小认证：注册 / 登录 / 登出 / me，JWT httpOnly Cookie，proxy 守卫
- [x] 购物车：查看 / 加购 / 改数量 / 删除，库存与归属校验，Header 徽标
- [x] 订单：购物车下单（会员折扣快照）、列表、详情、模拟支付、取消
- [x] 后台管理：商品 / 分类 CRUD、订单状态流转（ADMIN 角色校验）
- [ ] 结算页（地址填写）
- 实施顺序见 `docs/architecture.md` 第六节。

## 技术栈（版本已锁定）

| 依赖 | 版本 |
|---|---|
| Next.js | 16.5.0（App Router + Turbopack） |
| React / React DOM | 19.3.1 |
| TypeScript | 5.9.3 |
| TailwindCSS | 4.3.5（`@tailwindcss/turbopack`） |
| Prisma / @prisma/client | 5.22.0 |
| SQLite | 文件 `prisma/dev.db` |
| zod | 4.6.7 |
| jose | 6.2.19 |
| bcryptjs | 3.0.3 |
| tsx | 4.23.15（seed 脚本） |

## 常用命令

```bash
npm run dev          # 开发服务器（Turbopack）
npm run build        # 生产构建 + TypeScript 检查（功能完成后必须通过）
npm run lint         # ESLint
npm test             # 逻辑层单元/集成测试（Node 内置 runner）
npm run db:generate  # prisma generate
npm run db:migrate   # prisma migrate dev
npm run db:seed      # 运行 prisma/seed.ts
npm run db:studio    # Prisma Studio
```

首次启动：复制 `.env.example` 为 `.env` 并填入 `AUTH_SECRET`，然后 `npm run db:migrate && npm run db:seed`。

## 架构约定

- **单体分层**：`src/app`（页面与 API）+ `src/components` + `src/lib`，数据层只有 Prisma。
- **读写分离模式**：
  - 读：Server Component 直接调用 Prisma（列表、详情、订单页），利于 SEO 与首屏。
  - 写：Route Handlers（`src/app/api/**/route.ts`）提供 REST 接口，Client Component `fetch` 后 `router.refresh()` 刷新服务端数据。
- **认证**：
  - `bcryptjs` 哈希密码；`jose` 签发 HS256 JWT（7 天），存 `httpOnly` Cookie（`sameSite=lax`，生产 `secure`）。
  - `src/proxy.ts`（Next 16 中替代 `middleware.ts`）做路由守卫：受保护页面未登录跳 `/login?next=...`，API 返回 401；管理员角色由 `/admin` layout 与后台 API 的数据库校验判断，不依赖 JWT 角色。
  - Route Handler 内用 `lib/auth.ts` 的 `getCurrentUser()` / `requireAdmin()` 二次校验，不信任代理层注入。
  - 登录/注册接口通过 `lib/rate-limit.ts` 固定窗口限流：登录按来源（30 次/15 分钟）与账号（10 次/15 分钟）双维度限制。默认 `TRUSTED_PROXY_HOPS=0` 不信任 `X-Forwarded-For` / `X-Real-IP`（直连部署下按全局来源计数）；置于可信代理后时配置层数并从转发链右侧取 IP。进程内内存实现，多实例部署需换 Redis 等共享存储。
- **数据访问**：`lib/db.ts` 导出 PrismaClient 单例（`globalThis` 缓存，避免 dev 热重载重复实例）。
- **校验**：`lib/validators.ts` 用 zod 定义所有输入 schema，API 入口统一校验。
- **状态管理**：不引入 Redux/Zustand；数据库是购物车的唯一事实来源，客户端操作后刷新服务端数据。

## 目录规划

```
src/
├─ proxy.ts                 # 路由守卫（Next 16）
├─ app/
│  ├─ page.tsx              # 首页商品列表（searchParams: q/category/page）
│  ├─ products/[id]/        # 商品详情
│  ├─ cart/                 # 购物车
│  ├─ checkout/             # 结算
│  ├─ orders/               # 订单列表 / 详情
│  ├─ login/ register/      # 认证页
│  ├─ admin/                # 后台（layout 校验角色）
│  │  ├─ products/ categories/ orders/
│  └─ api/                  # REST Route Handlers
├─ components/
│  ├─ ui/ shop/ admin/
└─ lib/
   ├─ db.ts auth.ts validators.ts
   ├─ money.ts member.ts constants.ts utils.ts
```

## 数据模型（Prisma）

- **User**：`email` 唯一、`passwordHash`、`name`、`role`（USER/ADMIN）、`memberLevel`（0-3）、`totalSpent`（累计实付，分）
- **Category**：`name`、`slug`（均唯一）
- **Product**：`name`、`description`、`price`（分）、`imageUrl`、`stock`、`categoryId`
- **CartItem**：`userId` + `productId` 复合唯一，`quantity`
- **Order**：`status`（PENDING/PAID/SHIPPED/COMPLETED/CANCELLED）、`originalAmount`、`discountRate`、`totalAmount`、`address`
- **OrderItem**：商品名称与单价**快照**、`quantity`；`productId` 可为空（商品删除后保留历史订单）

SQLite 不支持 Prisma enum，所有状态字段用 `String` + `lib/constants.ts` 中的 TS 联合类型。

## 会员体系（核心业务规则）

累计实付金额达到门槛即升级，折扣从**下一笔订单**生效：

| 等级 | 累计消费门槛（≥） | 后续订单折扣（discountRate 万分比） |
|---|---|---|
| 普通（0） | — | 无折扣（10000） |
| 心悦1级（1） | ¥8,000（800000 分） | 9.5 折（9500） |
| 心悦2级（2） | ¥80,000（8000000 分） | 9 折（9000） |
| 心悦3级（3） | ¥100,000（10000000 分） | 8.5 折（8500） |

- 下单时按用户**当前**等级计算 `originalAmount / discountRate / totalAmount` 并快照到订单；升级不影响历史订单。
- 支付成功时执行 `payOrder()` 事务：`totalSpent += totalAmount` → 重算 `memberLevel`。模拟支付 API 与后台改状态共用此函数。
- 用户只能取消待付款（PENDING）订单，仅回补库存；已支付订单的取消/退款由后台管理员操作（`cancelOrderAsAdmin()`）：`totalSpent -= totalAmount`（不低于 0）→ 重算 `memberLevel`，允许降级。这样避免普通用户通过「支付升级 → 用折扣下单 → 取消原订单退款」套取会员折扣。
- 跨越门槛的订单按支付前等级计价；正常支付升级只升不降，退款重算可能降级。

## 编码约定

- **金额一律用整数分**（`Int`）；`lib/money.ts` 负责元/分转换与 `¥` 格式化；折扣率用万分比整数参与运算，避免浮点误差。
- 订单创建、支付升级、库存扣减必须放在 `prisma.$transaction` 中；库存不足返回 409 并整体回滚。
- 价格、折扣、角色、订单归属等敏感数据一律服务端重算/校验，不信任客户端传值。
- API 错误码约定：400 参数校验失败、401 未登录、403 无权限、404 不存在、409 冲突（库存不足 / 分类下仍有商品）。
- Tailwind 4 为 CSS-first 配置：主题写在 `src/app/globals.css` 的 `@theme` 中，项目没有 `tailwind.config.js`。
- 安全响应头在 `next.config.ts` 统一配置（`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、CSP `frame-ancestors`、生产环境 HSTS）。
- TypeScript 严格模式，路径别名 `@/*` → `src/*`。
- 修改 Prisma schema 后必须运行 `npm run db:generate` 与 `npm run db:migrate`。

## 环境变量

| 变量 | 说明 |
|---|---|
| `DATABASE_URL` | `file:./dev.db`（相对 `prisma/schema.prisma`） |
| `AUTH_SECRET` | JWT 签名密钥，32 字节随机 Base64；`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` 生成 |
| `TRUSTED_PROXY_HOPS` | 可信反向代理层数，限流取真实 IP 用；`0`（默认）不信任转发头，部署在可信代理后按实际层数设置 |

`.env` 已 gitignore，禁止提交；`.env.example` 提交用于说明。种子账号（仅开发环境）：管理员 `admin@minimall.local / Admin123456`，演示会员 `member@minimall.local / Member123456`。

## 注意事项

- **Next.js 16 有破坏性变更**：`middleware.ts` 已改为 `proxy.ts`；不确定 API 时先读 `node_modules/next/dist/docs/` 下的对应文档。
- **Prisma 5.22.0 是 5.x 终版**，本机 Node 26 不在官方支持矩阵（18/20/22）内；若出现引擎兼容问题，改用 Node 22 LTS，或升级 Prisma 7（需 `prisma.config.ts` + `@prisma/adapter-better-sqlite3`）。
- Turbopack 下若 Prisma 打包报错，在 `next.config.ts` 添加 `serverExternalPackages: ["@prisma/client", "prisma"]`。
- SQLite 仅适合本地/单机；部署 Vercel 需换 Turso 或 PostgreSQL。
- 模拟支付不接入真实支付渠道。
- 测试使用 Node 内置 runner（`node --import tsx --test`）：Vitest 5/4 在本机 Node 26 + Windows 下无法启动；涉及数据库的测试使用已播种的 `prisma/dev.db`。

<!-- superpowers-zh:begin (do not edit between these markers) -->
# Superpowers-ZH 中文增强版

本项目已安装 superpowers-zh 技能框架（21 个 skills）。

## 核心规则

1. **收到任务时，先检查是否有匹配的 skill** — 哪怕只有 1% 的可能性也要检查
2. **设计先于编码** — 收到功能需求时，先用 brainstorming skill 做需求分析
3. **测试先于实现** — 写代码前先写测试（TDD）
4. **验证先于完成** — 声称完成前必须运行验证命令

## 可用 Skills

Skills 位于 `.claude/skills/` 目录，每个 skill 有独立的 `SKILL.md` 文件。

- **brainstorming**: 在任何创造性工作之前必须使用此技能——创建功能、构建组件、添加功能、修改行为，或筹划任何新东西，无论是软件还是软件之外（一场分享、一门生意、一次装修）。
- **chinese-code-review**: 中文 review 沟通参考——话术模板、分级标注（必须修复/建议修改/仅供参考）、国内团队常见反模式应对。仅在用户显式 /chinese-code-review 时调用，不要根据上下文自动触发。
- **chinese-commit-conventions**: 中文 commit 与 changelog 配置参考——Conventional Commits 中文适配、commitlint/husky/commitizen 中文模板、conventional-changelog 中文配置。仅在用户显式 /chinese-commit-conventions 时调用，不要根据上下文自动触发。
- **chinese-documentation**: 中文文档排版参考——中英文空格、全半角标点、术语保留、链接格式、中文文案排版指北约定。仅在用户显式 /chinese-documentation 时调用，不要根据上下文自动触发。
- **chinese-git-workflow**: 国内 Git 平台配置参考——Gitee、Coding.net、极狐 GitLab、CNB 的 SSH/HTTPS/凭据/CI 接入差异与镜像同步配置。仅在用户显式 /chinese-git-workflow 时调用，不要根据上下文自动触发。
- **diagnosing-superpowers**: 当一次 superpowers 会话出了问题、你的人类伙伴想知道原因时使用——重复劳动、无视计划、磕磕绊绊、结果质量差、某个技能没触发、"太慢了"、"为什么这么贵"、"它到底在干什么"——或者想给 superpowers 维护者整理一份 bug 报告；适用于当前会话，或按 id / 路径指定的过往会话，任何工具均可
- **dispatching-parallel-agents**: 当面对 2 个以上可以独立进行、无共享状态或顺序依赖的任务时使用
- **executing-plans**: 当你要在当前会话里亲自担任实现者执行一份实现计划时使用——你的人类伙伴选择了内联执行，或者没有可用的子智能体工具
- **finishing-a-development-branch**: 当实现完成、所有测试通过、需要决定如何集成这份工作时使用
- **mcp-builder**: 在构建 MCP 服务器或 MCP 工具时使用 —— 系统化的生产级 MCP 构建方法论，覆盖工具设计、错误处理、传输层选择与测试，让 AI 助手连接外部能力
- **receiving-code-review**: 收到代码审查反馈后、实施建议之前使用，尤其当反馈不明确或技术上有疑问时——需要技术严谨性和验证，而非敷衍附和或盲目执行
- **requesting-code-review**: 完成任务、实现重要功能或合并前使用，用于验证工作成果是否符合要求
- **subagent-driven-development**: 当在当前会话中执行包含独立任务的实现计划时使用
- **systematic-debugging**: 遇到任何 bug、测试失败或异常行为时使用，在提出修复方案之前执行
- **test-driven-development**: 在实现任何功能或修复 bug 时使用，在编写实现代码之前
- **using-git-worktrees**: 当需要开始与当前工作区隔离的功能开发，或在执行实现计划之前使用——通过原生工具或 git worktree 回退机制确保隔离工作区存在
- **using-superpowers**: 在开始任何对话时使用——确立如何查找和使用技能，要求在任何响应（包括澄清性问题）之前调用 Skill 工具
- **verification-before-completion**: 在宣称工作完成、已修复或测试通过之前使用，在提交或创建 PR 之前——必须运行验证命令并确认输出后才能声称成功；始终用证据支撑断言
- **workflow-runner**: 在 Claude Code / OpenClaw / Cursor 中直接运行 agency-orchestrator YAML 工作流——无需 API key，使用当前会话的 LLM 作为执行引擎。当用户提供 .yaml 工作流文件或要求多角色协作完成任务时触发。
- **writing-plans**: 当你有规格说明或需求用于多步骤任务时使用，在动手写代码之前
- **writing-skills**: 当创建新技能、编辑现有技能或在部署前验证技能是否有效时使用

## 如何使用

当任务匹配某个 skill 时，使用 `Skill` 工具加载对应 skill 并严格遵循其流程。绝不要用 Read 工具读取 SKILL.md 文件。

如果你认为哪怕只有 1% 的可能性某个 skill 适用于你正在做的事情，你必须调用该 skill 检查。
<!-- superpowers-zh:end -->
