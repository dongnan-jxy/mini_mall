# Mini Mall 架构设计

## 一、背景与目标

Mini Mall 是一个全栈单体微型电商示例，覆盖从商品浏览到下单、模拟支付、会员升级和后台管理的完整链路：

- 商品列表、详情、关键字搜索、分类筛选、分页
- 用户注册 / 登录 / 登出
- 购物车加购、改数量、删除
- 从购物车下单、订单列表 / 详情、模拟支付、取消
- 心悦会员体系：按累计实付自动升级，后续订单享受折扣
- 后台管理：商品 / 分类 CRUD、全部订单与状态流转
- AI 导购：独立 Python FastAPI Agent，通过 function calling 搜索商品、查库存、看购物车、加购

技术栈：**Next.js 16 + TypeScript + Prisma 5 + SQLite + TailwindCSS 4**，AI 导购使用 **Python 3.13 + FastAPI + OpenAI 兼容接口**。

## 二、技术栈与版本

| 依赖 | 版本 | 说明 |
|---|---|---|
| Node.js | ≥ 20.9（推荐 22 LTS） | Prisma 5 官方支持 18 / 20 / 22 |
| next | 16.5.0 | App Router、Turbopack、`proxy.ts` 替代 middleware |
| react / react-dom | 19.3.1 | |
| typescript | 5.9.3 | 严格模式 |
| prisma / @prisma/client | 5.22.0 | SQLite，金额使用整数分 |
| tailwindcss / @tailwindcss/turbopack | 4.3.5 | CSS-first 配置（`@theme`） |
| zod | 4.6.7 | API 入参校验 |
| jose | 6.2.19 | HS256 JWT 签发 / 验证 |
| bcryptjs | 3.0.3 | 密码哈希 |
| tsx | 4.23.15 | 运行 seed 脚本与 Node 测试 |
| Python | 3.13 | Agent 服务 |
| fastapi / uvicorn | 0.135.1 / 0.46.0 | Agent HTTP 服务 |
| openai（Python SDK） | 2.26.0 | OpenAI 兼容接口 + tool calling |
| httpx | 0.28.1 | Agent 复用 Mini Mall REST 接口 |
| python-dotenv | 1.2.1 | 读取 `agent/.env` |

## 三、架构总览

全栈单体 + 分层：

```text
Browser
  └─ Next.js App Router
       ├─ Server Components ──► Prisma ──► SQLite (prisma/dev.db)   # 读：列表 / 详情 / 订单
       ├─ Route Handlers (REST) ──► Prisma                           # 写：购物车 / 下单 / 后台
       ├─ /api/assistant ──► Python FastAPI Agent                   # AI 导购
       └─ proxy.ts ── JWT 校验 ──► 页面重定向 / API 401

Python Agent ──► OpenAI 兼容 LLM（tool calling）
             └─► 现有 REST 接口（Cookie 透传）──► Next.js ──► Prisma
```

关键决策：

1. **读写分离**：商品列表、详情、订单页等读操作由 Server Component 直接查库，利于首屏与 SEO；购物车、下单、后台表单等写操作走 Route Handlers，Client Component `fetch` 成功后 `router.refresh()`。
2. **认证**：`bcryptjs` 哈希密码，`jose` 签发 HS256 JWT（7 天），写入 `httpOnly` Cookie（`sameSite=lax`，生产 `secure`）。`src/proxy.ts` 对 `/cart`、`/orders`、`/admin` 及对应 API 做登录拦截；管理员角色由 admin layout 和后台 API 查询数据库判断，不依赖 JWT 中的角色。
3. **服务端校验**：Route Handler 内用 `getCurrentUser()` / `requireAdmin()` 二次校验；价格、折扣、角色、订单归属等敏感数据一律服务端重算。
4. **数据访问**：`lib/db.ts` 导出 PrismaClient 单例（`globalThis` 缓存），避免开发热重载重复实例。
5. **金额**：数据库统一存整数分（`Int`）；`lib/money.ts` 负责元 / 分转换与 `¥` 格式化；折扣率用万分比整数参与运算，避免浮点误差。
6. **状态管理**：不引入 Redux / Zustand；数据库是购物车的唯一事实来源。
7. **AI 导购**：独立 Python 服务，不直接访问数据库；Next.js 同源入口负责登录、限流、请求体上限与 zod 校验，再带内部共享密钥和 session Cookie 调用 Agent。Agent 用 function calling 调用工具，工具再通过现有 REST 接口完成查询与加购。

## 四、数据模型

| 模型 | 关键字段 | 说明 |
|---|---|---|
| **User** | `id`, `email`(unique), `passwordHash`, `name`, `role`, `memberLevel`, `totalSpent`, timestamps | `role`: USER / ADMIN；`memberLevel`: 0–3；`totalSpent` 为累计实付（分） |
| **Category** | `id`, `name`(unique), `slug`(unique) | 删除时若有商品则 Restrict |
| **Product** | `id`, `name`, `description`, `price`(分), `imageUrl?`, `stock`, `categoryId`, timestamps | 属于 Category；1–N CartItem / OrderItem |
| **CartItem** | `id`, `userId`, `productId`, `quantity`, timestamps | `@@unique([userId, productId])`；商品删除时 Cascade |
| **Order** | `id`, `userId`, `status`, `originalAmount`, `discountRate`, `totalAmount`, `address?`, timestamps | `status`: PENDING / PAID / SHIPPED / COMPLETED / CANCELLED |
| **OrderItem** | `id`, `orderId`, `productId?`, `productName`, `unitPrice`, `quantity` | 商品名称与单价快照；商品删除后 `productId` 置空 |

SQLite 不支持 Prisma enum，状态字段使用 `String` + `lib/constants.ts` 中的 TS 联合类型。

## 五、金额与会员规则

- 金额全部以分存储；`originalAmount = Σ(unitPrice × quantity)`，`totalAmount = round(originalAmount × discountRate / 10000)`。
- 折扣率 `discountRate` 为万分比整数（10000 = 无折扣），下单时按会员等级快照写入订单。
- 会员等级：

| 等级 | 累计实付门槛（≥） | 后续订单折扣 |
|---|---|---|
| 普通（0） | — | 无折扣（10000） |
| 心悦 1 级（1） | ¥8,000（800000 分） | 9.5 折（9500） |
| 心悦 2 级（2） | ¥80,000（8000000 分） | 9 折（9000） |
| 心悦 3 级（3） | ¥100,000（10000000 分） | 8.5 折（8500） |

- 支付成功时执行 `payOrder()` 事务：`totalSpent += totalAmount` → 重算 `memberLevel`，只升不降。
- 用户只能取消待付款（PENDING）订单，仅回补库存；已支付订单的取消 / 退款由后台管理员操作（`cancelOrderAsAdmin()`）：`totalSpent -= totalAmount`（不低于 0）→ 重算等级，允许降级。该限制避免用户通过「支付升级 → 折扣下单 → 取消原订单退款」套取会员折扣。
- 历史订单保存成交时的金额与折扣快照，等级变化不影响历史订单。

## 六、API 设计

| 分组 | 端点 | 说明 |
|---|---|---|
| 公开 | `GET /api/products?search=&category=&page=` | 名称搜索 + 分类 slug 筛选 + 分页 |
| 公开 | `GET /api/products/[id]` | 商品详情 |
| 公开 | `GET /api/categories` | 分类列表 |
| 认证 | `POST /api/auth/register` | 校验 → 唯一性检查 → bcrypt → 创建用户 → 自动登录 |
| 认证 | `POST /api/auth/login` | 校验密码并签发会话 Cookie |
| 认证 | `POST /api/auth/logout` | 清除会话 Cookie |
| 认证 | `GET /api/auth/me` | 当前用户信息 |
| 购物车 | `GET /api/cart`、`POST /api/cart` | 查看 / 加购（upsert 合并数量） |
| 购物车 | `PUT /api/cart/[itemId]`、`DELETE /api/cart/[itemId]` | 改数量（0 等价删除）/ 删除 |
| 订单 | `GET /api/orders`、`POST /api/orders` | 我的订单 / 从购物车下单 |
| 订单 | `GET /api/orders/[id]`、`PUT /api/orders/[id]` | 订单详情（仅本人）/ 模拟支付 |
| 订单 | `POST /api/orders/[id]/cancel` | 取消待付款订单 |
| 后台 | `GET/POST /api/admin/products`、`GET/PUT/DELETE /api/admin/products/[id]` | 商品 CRUD |
| 后台 | `GET/POST /api/admin/categories`、`DELETE /api/admin/categories/[id]` | 分类 CRUD（有商品时删除返回 409） |
| 后台 | `GET /api/admin/orders`、`PUT /api/admin/orders/[id]` | 全部订单 + 状态流转 |
| AI 导购 | `POST /api/assistant` | 登录 + 按用户限流 + zod + 64 KB body 上限，转发 Python Agent |

错误码约定：400 参数校验失败、401 未登录、403 无权限、404 不存在、409 冲突（库存不足 / 分类下仍有商品 / 状态不允许）。

## 七、关键事务

**下单**（`createOrderFromCart`）：

1. 读取用户与购物车，购物车为空返回 `EMPTY_CART`。
2. 按当前会员等级计算 `originalAmount / discountRate / totalAmount`。
3. 创建 Order + OrderItem 快照。
4. 逐项用 `updateMany({ where: { stock: { gte: quantity } } })` 原子扣减库存；失败则整体回滚并返回缺货商品。
5. 删除购物车行，并用删除行数校验购物车未被并发修改。

**支付**（`payOrder`）：PENDING → PAID，累计 `totalSpent` 并重算 `memberLevel`，同一事务提交。前端模拟支付与后台标记已支付共用该函数。

**取消**：

- 用户取消：仅 PENDING，回补库存。
- 管理员取消：任意未取消状态；已支付订单退款、扣减累计实付并允许降级。

## 八、安全设计

- 密码使用 bcrypt 哈希；JWT 使用 HS256，密钥来自 `AUTH_SECRET`，缺失时启动失败。
- Cookie 使用 `httpOnly` + `sameSite=lax`，生产环境 `secure`。
- 登录 / 注册接口使用进程内固定窗口限流：登录按来源（30 次 / 15 分钟）与账号（10 次 / 15 分钟）双维度；注册按来源（10 次 / 小时）。默认 `TRUSTED_PROXY_HOPS=0`，不信任可伪造的转发头；部署在可信反向代理后时按实际层数配置。
- 所有写接口用 zod 校验；价格、折扣、库存、订单归属由服务端重新计算 / 校验。
- 库存扣减、订单创建、支付升级、退款均放在 `prisma.$transaction` 中。
- `next.config.ts` 统一设置安全响应头：`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`、CSP `frame-ancestors 'none'`，生产环境附加 HSTS。
- 图片地址只允许站内绝对路径或 `http(s)` 外链，拒绝协议相对地址与控制字符。

## 九、目录结构

```text
mini_mall/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts
├─ public/images/products/        # 本地 SVG 占位图
├─ agent/                         # Python FastAPI AI 导购 Agent
│  ├─ app/                        # config、models、prompts、tools、llm、main
│  └─ tests/
├─ src/
│  ├─ proxy.ts                    # Next 16 路由守卫
│  ├─ app/
│  │  ├─ page.tsx                 # 首页商品列表
│  │  ├─ products/[id]/           # 商品详情
│  │  ├─ cart/                    # 购物车
│  │  ├─ orders/                  # 订单列表 / 详情
│  │  ├─ login/ register/         # 认证页
│  │  ├─ admin/                   # 后台（layout 校验角色）
│  │  └─ api/                     # REST Route Handlers（含 /api/assistant）
│  ├─ components/                 # shop / cart / orders / admin / auth / assistant
│  └─ lib/
│     ├─ db.ts auth.ts validators.ts
│     ├─ money.ts orders.ts cart.ts constants.ts
│     ├─ rate-limit.ts safe-redirect.ts session.ts
│     ├─ assistant.ts
│     └─ ...
└─ docs/
   └─ architecture.md
```

## 十、AI 导购 Agent

```text
Browser
  └─ POST /api/assistant（同源，自动带 session cookie）
       └─ Next.js Route Handler
            登录校验 → 按用户限流 → 64 KB 上限 → zod 校验
            → POST {AGENT_SERVICE_URL}/chat
                 X-Internal-Token + 仅 session cookie
                 └─ Python FastAPI Agent
                      ├─ GET /api/auth/me       识别用户与会员等级
                      ├─ GET /api/categories
                      ├─ GET /api/products
                      ├─ GET /api/products/{id}
                      ├─ GET /api/cart
                      └─ POST /api/cart
                 └─ OpenAI 兼容 LLM（tool calling，最多 4 轮）
       └─ { reply, products, toolCalls, cartChanged }
```

关键约束：

- Agent 只监听 `127.0.0.1`，Next.js 用独立 `AGENT_INTERNAL_SECRET` 调用；不复用 `AUTH_SECRET`。
- Next.js 只透传 `minimall_session`，不转发浏览器其它 Cookie；Python 再用该 Cookie 调现有接口。
- 工具参数由 Pydantic 校验：商品 ID 匹配 `^[A-Za-z0-9_-]{1,64}$` 并 `quote`，分类 slug 匹配 `^[a-z0-9-]{1,50}$`，查询参数交给 httpx 编码。
- 工具白名单：`list_categories`、`search_products`、`get_product_detail`、`get_cart`、`add_to_cart`；没有下单、支付、改价、退款、删除购物车。
- 工具循环最多 4 轮、8 次调用；达到上限后以 `tool_choice="none"` 收尾；每个 `tool_call_id` 都必须有 tool 消息。
- 总预算 50s、单次 LLM 20s、单次工具 5s；超时返回 504，LLM/上游异常返回 502。
- 最终展示的 `products` 只来自工具结果，`reply` 按纯文本渲染；不把 LLM 输出当链接或 HTML。
- 对话历史由浏览器保存：最多展示 50 条，发送时取最近 10 条；服务端无状态，不新增 Prisma 表。

环境变量（`agent/.env`）：`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`、`MINI_MALL_BASE_URL`、`AGENT_INTERNAL_SECRET`，以及可选的超时/轮数配置。根目录 `.env` 需要 `AGENT_SERVICE_URL`、`AGENT_INTERNAL_SECRET`、`AGENT_TIMEOUT_MS`。

## 十一、验证与已知限制

验证：

- `npm test`：Node 内置 runner，141 个用例，覆盖金额、会员、购物车、订单事务、认证、限流、校验、页面守卫与 Agent 客户端。
- `npm run agent:test`：pytest，43 个用例，覆盖工具参数校验、路径注入、分页聚合、tool-call 循环、最大轮数与超时。
- `npm run lint` / `npm run typecheck` / `npm run build`。

已知限制：

- SQLite 仅适合本地 / 单机；部署到无持久磁盘的平台需换 PostgreSQL 或 Turso。
- 模拟支付不接入真实支付渠道。
- JWT 无状态，登出仅清 Cookie，没有服务端即时吊销。
- 限流为进程内内存实现，多实例部署需换 Redis 等共享存储。
- 结算页（地址填写）尚未实现，当前从购物车直接下单，订单 `address` 为空。
- AI 导购为非流式响应，对话历史只存在浏览器，不落库；商品搜索只匹配名称且聚合前 2 页。
- Agent 对话会发送给配置的 LLM 服务商；服务仅监听本机，生产部署需内网隔离与 HTTPS。
