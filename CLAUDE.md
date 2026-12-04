# CLAUDE.md — Mini Mall

## 项目概述

Mini Mall 是一个全栈单体微型电商项目，功能范围：

- 商品浏览：列表、详情、关键字搜索、分类筛选、分页
- 用户注册 / 登录 / 登出
- 购物车：加购、改数量、删除
- 下单与订单管理：模拟支付、取消、状态流转
- 心悦会员体系：按累计实付金额自动升级，后续订单享受折扣
- 后台管理：商品 / 分类 CRUD、全部订单与状态管理
- AI 导购：独立 Python FastAPI Agent，通过 function calling 搜索商品、查库存、看购物车、加购（不提供下单/支付能力）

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
- [x] AI 导购 Agent：Python FastAPI + OpenAI 兼容 tool calling、同源入口鉴权限流、前端聊天面板
- [ ] 结算页（地址填写）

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
| Python | 3.13 |
| FastAPI / uvicorn | 0.135.1 / 0.46.0 |
| openai（Python SDK） | 2.26.0 |
| httpx | 0.28.1 |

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
npm run agent:install # 安装 Python Agent 依赖
npm run agent:dev    # 启动 Agent（127.0.0.1:8000）
npm run agent:test   # Python 测试（pytest）
```

首次启动：复制 `.env.example` 为 `.env` 并填入 `AUTH_SECRET`，然后 `npm run db:migrate && npm run db:seed`。AI 导购还需要复制 `agent/.env.example` 为 `agent/.env`，填入 `LLM_API_KEY` 和与根目录一致的 `AGENT_INTERNAL_SECRET`。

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
- **AI 导购**：浏览器只调同源 `/api/assistant`；Next.js 完成登录、按用户限流、64 KB body 上限与 zod 校验，再带 `AGENT_INTERNAL_SECRET` 和 session Cookie 调 Python Agent。Agent 通过现有 REST 接口操作，不直接访问数据库；工具白名单不含下单/支付/改价/退款，工具循环最多 4 轮、8 次调用。

## 目录规划

```
agent/                      # Python FastAPI AI 导购 Agent
├─ app/                     # config、models、prompts、tools、llm、main
└─ tests/
src/
├─ proxy.ts                 # 路由守卫（Next 16）
├─ app/
│  ├─ page.tsx              # 首页商品列表（searchParams: search/category/page）
│  ├─ products/[id]/        # 商品详情
│  ├─ cart/                 # 购物车
│  ├─ checkout/             # 结算（待实现）
│  ├─ orders/               # 订单列表 / 详情
│  ├─ login/ register/      # 认证页
│  ├─ admin/                # 后台（layout 校验角色）
│  │  ├─ products/ categories/ orders/
│  └─ api/                  # REST Route Handlers
├─ components/
│  ├─ ui/ shop/ admin/ assistant/
└─ lib/
   ├─ db.ts auth.ts session.ts validators.ts
   ├─ money.ts orders.ts cart.ts constants.ts
   ├─ rate-limit.ts safe-redirect.ts prisma-errors.ts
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
| `AGENT_SERVICE_URL` | Python Agent 地址，默认 `http://127.0.0.1:8000` |
| `AGENT_INTERNAL_SECRET` | Next.js 与 Agent 的共享密钥，需与 `agent/.env` 一致；不要复用 `AUTH_SECRET` |
| `AGENT_TIMEOUT_MS` | 调用 Agent 的超时，默认 `60000` |

`agent/.env`（gitignore）另有 `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`、`MINI_MALL_BASE_URL`，以及可选的超时/轮数配置。

`.env` 已 gitignore，禁止提交；`.env.example` 提交用于说明。种子账号（仅开发环境）：管理员 `admin@minimall.local / Admin123456`，演示会员 `member@minimall.local / Member123456`。

## 注意事项

- **Next.js 16 有破坏性变更**：`middleware.ts` 已改为 `proxy.ts`；不确定 API 时先读 `node_modules/next/dist/docs/` 下的对应文档。
- **Prisma 5.22.0 是 5.x 终版**，官方支持 Node 18/20/22；使用 Node 26 等较新版本时如遇引擎兼容问题，改用 Node 22 LTS，或升级 Prisma 7（需 `prisma.config.ts` + `@prisma/adapter-better-sqlite3`）。
- Turbopack 下若 Prisma 打包报错，在 `next.config.ts` 添加 `serverExternalPackages: ["@prisma/client", "prisma"]`。
- SQLite 仅适合本地/单机；部署 Vercel 需换 Turso 或 PostgreSQL。
- 模拟支付不接入真实支付渠道。
- 测试使用 Node 内置 runner（`node --import tsx --test`）；涉及数据库的测试使用已播种的 `prisma/dev.db`；Python 测试使用 pytest（`npm run agent:test`）。
- AI 导购的 Python 服务只监听 `127.0.0.1`，浏览器不直连；生产部署需内网隔离与 HTTPS。
- 对话内容会发送给配置的 LLM 服务商；前端最多展示 50 条、发送最近 10 条，不落库。
- Agent 的商品搜索只匹配名称且聚合前 2 页；不提供下单、支付、改价、退款工具。


