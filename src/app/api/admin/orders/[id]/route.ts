import { NextResponse } from "next/server";
import { getAdminOrResponse } from "@/lib/admin";
import { updateOrderStatusAsAdmin } from "@/lib/orders";
import { adminOrderStatusSchema } from "@/lib/validators";

/** 后台更新订单状态 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = adminOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const result = await updateOrderStatusAsAdmin(id, parsed.data.status);

  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 });
  }
  if (result === "INVALID_TRANSITION") {
    return NextResponse.json(
      { error: "当前状态不允许该操作" },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true });
}
