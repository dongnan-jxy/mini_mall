import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { cancelOrder } from "@/lib/orders";

/** 取消订单：仅待付款订单可由用户取消；已支付订单的取消/退款由管理员处理 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { id } = await params;
  const result = await cancelOrder(user.id, id);

  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 });
  }
  if (result === "ALREADY_CANCELLED") {
    return NextResponse.json({ error: "订单已取消" }, { status: 409 });
  }
  if (result === "STATUS_CHANGED") {
    return NextResponse.json(
      { error: "订单状态已变化，请刷新后重试" },
      { status: 409 },
    );
  }
  if (result === "REQUIRES_ADMIN") {
    return NextResponse.json(
      { error: "已支付订单需由管理员取消并退款" },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true });
}
