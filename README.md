# Mini Mall

一个覆盖「浏览商品 → 加购 → 下单 → 模拟支付 → 会员升级 → 后台管理」完整链路的全栈微型电商示例。

![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?logo=prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

## English Summary

Mini Mall is a full-stack e-commerce demo built with Next.js 16 (App Router), React 19, TypeScript, Prisma 5, SQLite, and Tailwind CSS 4. It includes JWT cookie authentication, a shopping cart, transactional order creation and mock payment, tiered membership discounts with immutable order snapshots, and an admin dashboard for products, categories, and order status. It also ships a separate Python FastAPI shopping assistant that uses OpenAI-compatible function calling to search products, check stock, and add items to the cart. The logic layer is covered by 141 Node tests plus 43 Python tests.

## 项目亮点

- **完整购物链路**：商品搜索 / 分类 / 分页 → 详情 → 购物车 → 下单 → 模拟支付 → 订单状态流转。
- **心悦会员体系**：累计实付自动升级，折扣在下单时快照到订单；退款重算允许降级。
- **事务与并发**：下单、扣库存、支付升级、退款都在 `prisma.$transaction` 内完成，库存不足整体回滚。
- **服务端安全**：JWT `httpOnly` Cookie、数据库角色二次校验、zod 入参校验、服务端重算价格 / 折扣、登录限流、安全响应头。
- **AI 导购 Agent**：独立 Python FastAPI 服务，通过 OpenAI 兼容接口的 function calling 调用分类、搜索、详情、购物车、加购 5 个工具；Next.js 同源入口负责鉴权、限流与请求校验，Agent 不直接访问数据库。
- **可验证**：22 个 Node 测试文件、141 个用例，加 43 个 Python 用例，覆盖金额、会员、购物车、订单事务、认证、限流、Agent 工具与路由守卫。

## 功能特性

| 模块 | 能力 |
|---|---|
| 商品 | 列表、详情、关键字搜索、分类筛选、分页 |
| 认证 | 注册、登录、登出、当前用户；bcrypt + JWT httpOnly Cookie |
| 购物车 | 加购、改数量、删除；库存上限与归属校验；Header 徽标 |
| 订单 | 从购物车下单、订单列表 / 详情、模拟支付、取消待付款订单 |
| 会员 | 累计实付升级、订单折扣快照、后台退款重算等级 |
| 后台 | 商品 / 分类 CRUD、全部订单与状态流转（ADMIN 角色校验） |
| AI 导购 | Python FastAPI Agent，自然语言搜索、库存查询、购物车查询与加购；工具白名单与内部密钥 |
| 安全 | 登录 / 注册限流、服务端 RBAC、安全响应头、订单归属校验 |

## 技术栈

| 依赖 | 版本 | 用途 |
|---|---|---|
| Next.js | 16.5.0 | App Router、Turbopack、`proxy.ts` 路由守卫 |
| React / React DOM | 19.3.1 | UI |
| TypeScript | 5.9.3 | 严格模式 |
| Prisma / @prisma/client | 5.22.0 | ORM + SQLite |
| SQLite | 文件 `prisma/dev.db` | 本地数据库 |
| TailwindCSS | 4.3.5 | CSS-first 主题 |
| zod | 4.6.7 | 输入校验 |
| jose | 6.2.19 | HS256 JWT |
| bcryptjs | 3.0.3 | 密码哈希 |
| Node.js | ≥ 20.9（推荐 22 LTS） | 运行环境 |
| Python | 3.13 | Agent 服务 |
| FastAPI / uvicorn | 0.135 / 0.46 | Agent HTTP 服务 |
| openai（Python SDK） | 2.26 | OpenAI 兼容接口 + tool calling |
| httpx | 0.28 | Agent 复用 Mini Mall REST 接口 |

## 快速开始

```bash
git clone https://github.com/dongnan-jxy/mini_mall.git
cd mini_mall
npm install

cp .env.example .env
# 生成 AUTH_SECRET 并填入 .env
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

npm run db:migrate
npm run db:seed
npm run dev
```

打开 <http://localhost:3000>。

### 启动 AI 导购 Agent

```bash
# 根目录 .env 增加 AGENT_INTERNAL_SECRET（与 agent/.env 一致）
npm run agent:install
cp agent/.env.example agent/.env
# 编辑 agent/.env：填 LLM_API_KEY，选择 LLM_BASE_URL / LLM_MODEL
npm run agent:dev
```

Agent 默认只监听 `127.0.0.1:8000`，浏览器不直接访问它；商城通过同源 `/api/assistant` 转发。

> Node 22 LTS 是推荐版本；本机 Node 26 也可运行，但 Prisma 5 的官方支持矩阵为 18 / 20 / 22。

### Windows 备注

如果 `npm run <script>` 提示找不到 `node`，可直接调用本地二进制：

```bash
node node_modules/next/dist/bin/next dev
node --import tsx --test "src/**/*.test.ts"
node node_modules/eslint/bin/eslint.js .
node node_modules/typescript/bin/tsc --noEmit
```

## 演示账号

| 角色 | 邮箱 | 密码 | 说明 |
|---|---|---|---|
| 管理员 | `admin@minimall.local` | `Admin123456` | 可访问 `/admin` |
| 演示会员 | `member@minimall.local` | `Member123456` | 心悦 1 级，累计实付 ¥79,000；支付一笔订单可升级 |

> 以上账号由 `prisma/seed.ts` 创建，**仅用于本地开发 / 演示**。

## 核心设计

- **读写分离**：Server Component 直接经 Prisma 读取列表 / 详情 / 订单；写操作走 REST Route Handlers，客户端 `router.refresh()` 同步服务端数据。
- **认证与授权**：`jose` 签发 HS256 JWT（7 天）写入 `httpOnly` Cookie；`src/proxy.ts` 做登录拦截；管理员角色在 layout 与后台 API 查询数据库二次校验，不信任 JWT 中的角色。
- **订单事务**：下单时读取当前会员等级计算折扣并快照；创建订单、扣库存、清空购物车在同一事务内完成。
- **金额精度**：全部使用整数分；折扣率为万分比整数，避免浮点误差。
- **限流**：登录按来源与账号双维度、注册按来源限流；默认不信任可伪造的 `X-Forwarded-For`（见 `TRUSTED_PROXY_HOPS`）。
- **安全响应头**：`next.config.ts` 统一设置 `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`、CSP `frame-ancestors`，生产环境附加 HSTS。
- **AI 导购**：浏览器只调用同源 `/api/assistant`；Next.js 完成登录校验、按用户限流、64 KB 请求体上限与 zod 校验，再携带内部密钥和 session Cookie 调用 Python Agent。Agent 通过 function calling 复用现有 REST 接口，不直接访问数据库；工具白名单不含下单、支付、改价、退款。

更多设计细节见 [docs/architecture.md](docs/architecture.md)。

> AI 导购的对话内容会发送给所配置的 LLM 服务商；Agent 服务仅用于本机/内网演示，不要输入敏感信息，生产部署需做内网隔离与 HTTPS。

## 测试与验证

```bash
npm test          # 141 个用例，Node 内置 test runner
npm run agent:test # 43 个 Python 用例（pytest）
npm run lint
npm run typecheck
npm run build
```

测试覆盖：金额与会员等级、购物车合并与库存、下单 / 支付 / 取消事务、订单归属、JWT 会话、限流、输入校验、路由守卫与开放重定向防护；Agent 侧覆盖工具参数校验、路径注入、分页聚合、tool-call 循环、最大轮数与超时。

## 项目结构

```text
mini_mall/
├─ prisma/                 # schema、migrations、seed
├─ public/images/products/ # 本地商品占位图
├─ agent/                  # Python FastAPI AI 导购 Agent
│  ├─ app/                 # config、models、prompts、tools、llm、main
│  └─ tests/               # pytest 用例
├─ src/
│  ├─ proxy.ts             # Next 16 路由守卫
│  ├─ app/                 # 页面 + REST Route Handlers
│  ├─ components/          # shop / cart / orders / admin / auth / assistant
│  └─ lib/                 # db、auth、orders、cart、validators、assistant...
└─ docs/
   └─ architecture.md
```

## Roadmap

- [ ] 结算页（收货地址填写）与地址校验
- [ ] 切换 PostgreSQL / Turso，支持多实例部署
- [ ] 接入真实支付渠道
- [ ] 会员权益页与升级进度展示
- [ ] AI 导购流式输出与会话持久化

## License

[MIT](LICENSE) © 2026 dongnan
