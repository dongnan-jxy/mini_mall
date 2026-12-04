import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { removeCartItem, updateCartItem } from "@/lib/cart";
import { updateCartItemSchema } from "@/lib/validators";

/** 修改购物车项数量（quantity 为 0 时删除） */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { itemId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updateCartItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const result = await updateCartItem(user.id, itemId, parsed.data.quantity);

  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "购物车项不存在" }, { status: 404 });
  }
  if (result === "STOCK") {
    return NextResponse.json({ error: "库存不足" }, { status: 409 });
  }

  return NextResponse.json({ ok: true });
}

/** 删除购物车项 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { itemId } = await params;
  const result = await removeCartItem(user.id, itemId);

  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "购物车项不存在" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
