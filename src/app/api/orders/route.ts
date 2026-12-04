import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createOrderFromCart, listOrders } from "@/lib/orders";

/** 我的订单列表 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  return NextResponse.json({ orders: await listOrders(user.id) });
}

/** 从购物车创建订单 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const result = await createOrderFromCart(user.id);

  if (result.ok) {
    return NextResponse.json({ order: result.order }, { status: 201 });
  }

  if (result.reason === "EMPTY_CART") {
    return NextResponse.json({ error: "购物车是空的" }, { status: 400 });
  }

  if (result.reason === "CART_CHANGED") {
    return NextResponse.json(
      { error: "购物车已变化，请刷新后重试" },
      { status: 409 },
    );
  }

  return NextResponse.json(
    {
      error: `「${result.productName}」库存不足（剩余 ${result.available} 件）`,
      productId: result.productId,
    },
    { status: 409 },
  );
}
