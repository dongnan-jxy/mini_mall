import { z } from "zod";

/** 注册校验 */
export const registerSchema = z.object({
  name: z.string().trim().min(1, "请输入姓名").max(30, "姓名最多 30 个字符"),
  email: z.email("邮箱格式不正确"),
  password: z.string().min(6, "密码至少 6 位").max(72, "密码最多 72 位"),
});

/** 登录校验 */
export const loginSchema = z.object({
  email: z.email("邮箱格式不正确"),
  password: z.string().min(1, "请输入密码"),
});

/** 加入购物车校验 */
export const addCartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
});

/** 修改购物车数量校验（0 表示删除） */
export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});

/** 后台商品创建/更新校验（价格单位为分） */
export const adminProductSchema = z.object({
  name: z.string().trim().min(1, "请输入商品名称").max(80, "名称最多 80 个字符"),
  description: z
    .string()
    .trim()
    .min(1, "请输入商品描述")
    .max(1000, "描述最多 1000 个字符"),
  price: z
    .number()
    .int()
    .min(0, "价格不能为负数")
    .max(2_147_483_647, "价格过大"),
  stock: z
    .number()
    .int()
    .min(0, "库存不能为负数")
    .max(2_147_483_647, "库存过大"),
  categoryId: z.string().min(1, "请选择分类"),
  imageUrl: z
    .string()
    .trim()
    .max(500, "图片地址最多 500 个字符")
    .refine(
      (value) =>
        !/[\u0000-\u001F\u007F]/.test(value) &&
        (value === "" ||
          (value.startsWith("/") &&
            !value.startsWith("//") &&
            !value.startsWith("/\\")) ||
          /^https?:\/\//i.test(value)),
      "图片地址必须是站内路径或 http(s) 链接",
    )
    .optional(),
});

/** 后台分类创建校验 */
export const adminCategorySchema = z.object({
  name: z.string().trim().min(1, "请输入分类名称").max(30, "名称最多 30 个字符"),
  slug: z
    .string()
    .trim()
    .min(1, "请输入 slug")
    .max(50, "slug 最多 50 个字符")
    .regex(/^[a-z0-9-]+$/, "slug 只能包含小写字母、数字和连字符"),
});

/** 后台订单状态更新校验 */
export const adminOrderStatusSchema = z.object({
  status: z.enum(["PENDING", "PAID", "SHIPPED", "COMPLETED", "CANCELLED"]),
});

/** AI 导购对话校验：只接受 user/assistant，限制条数与总长度 */
export const assistantChatSchema = z
  .object({
    messages: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          content: z
            .string()
            .trim()
            .min(1, "消息不能为空")
            .max(2000, "单条消息最多 2000 个字符"),
        }),
      )
      .min(1, "至少需要一条消息")
      .max(12, "最多保留 12 条消息"),
  })
  .refine((value) => value.messages.at(-1)?.role === "user", {
    message: "最后一条消息必须来自用户",
    path: ["messages"],
  })
  .refine(
    (value) =>
      value.messages.reduce((sum, message) => sum + message.content.length, 0) <=
      12_000,
    {
      message: "消息总长度超过限制",
      path: ["messages"],
    },
  );
