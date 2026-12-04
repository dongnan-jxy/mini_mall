import { NextResponse } from "next/server";
import { getAdminOrResponse } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { adminCategorySchema } from "@/lib/validators";

/** 后台分类列表（含商品数量） */
export async function GET() {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      productCount: category._count.products,
    })),
  });
}

/** 后台新增分类 */
export async function POST(request: Request) {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const body = await request.json().catch(() => null);
  const parsed = adminCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const category = await prisma.category
    .create({
      data: { name: parsed.data.name, slug: parsed.data.slug },
      select: { id: true, name: true, slug: true },
    })
    .catch((error: unknown) => {
      if (isUniqueConstraintError(error)) {
        return null;
      }
      throw error;
    });

  if (!category) {
    return NextResponse.json(
      { error: "名称或 slug 已存在" },
      { status: 409 },
    );
  }

  return NextResponse.json({ category }, { status: 201 });
}
