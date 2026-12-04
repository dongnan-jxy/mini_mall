import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOrder, payOrder } from "@/lib/orders";

/** 订单详情（仅本人） */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { id } = await params;
  const order = await getOrder(user.id, id);

  if (!order) {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 });
  }

  return NextResponse.json({ order });
}

/** 模拟支付：仅 PENDING 订单可支付 */
export async function PUT(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { id } = await params;
  const result = await payOrder(user.id, id);

  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 });
  }
  if (result === "INVALID_STATUS") {
    return NextResponse.json(
      { error: "当前订单状态不能支付" },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true });
}
