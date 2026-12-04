import { NextResponse } from "next/server";
import { getAdminOrResponse } from "@/lib/admin";
import { listAllOrders } from "@/lib/orders";

/** 后台全部订单列表 */
export async function GET() {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  return NextResponse.json({ orders: await listAllOrders() });
}
