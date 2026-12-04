import { z } from "zod";

/** 注册校验 */
export const registerSchema = z.object({
  name: z.string().trim().min(1, "请输入姓名").max(30, "姓名最多 30 个字符"),
  email: z.email("邮箱格式不正确"),
  password: z.string().min(8, "密码至少 8 位").max(72, "密码最多 72 位"),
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
