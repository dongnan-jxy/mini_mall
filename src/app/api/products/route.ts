import { NextResponse } from "next/server";
import { listProducts } from "@/lib/products";

/** 商品列表：支持 search、category、page */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const result = await listProducts({
    search: searchParams.get("search") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    page: searchParams.get("page") ?? undefined,
  });

  return NextResponse.json(result);
}
