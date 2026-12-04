import { NextResponse } from "next/server";
import { listCategoriesWithCount } from "@/lib/products";

/** 分类列表：附带每个分类的商品数量 */
export async function GET() {
  return NextResponse.json(await listCategoriesWithCount());
}
