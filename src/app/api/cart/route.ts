import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { addToCart, getCart } from "@/lib/cart";
import { addCartItemSchema } from "@/lib/validators";

/** 查看当前用户购物车 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  return NextResponse.json(await getCart(user.id));
}

/** 加入购物车（同一商品合并数量） */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = addCartItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const result = await addToCart(
    user.id,
    parsed.data.productId,
    parsed.data.quantity,
  );

  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "商品不存在" }, { status: 404 });
  }
  if (result === "STOCK") {
    return NextResponse.json({ error: "库存不足" }, { status: 409 });
  }

  return NextResponse.json({ ok: true });
}
