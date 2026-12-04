import { NextResponse } from "next/server";
import { getAdminOrResponse } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { isForeignKeyConstraintError } from "@/lib/prisma-errors";
import { adminProductSchema } from "@/lib/validators";

/** 后台商品列表 */
export async function GET() {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const products = await prisma.product.findMany({
    include: { category: { select: { id: true, name: true, slug: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ products });
}

/** 后台新增商品 */
export async function POST(request: Request) {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const body = await request.json().catch(() => null);
  const parsed = adminProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const category = await prisma.category.findUnique({
    where: { id: parsed.data.categoryId },
    select: { id: true },
  });
  if (!category) {
    return NextResponse.json({ error: "分类不存在" }, { status: 400 });
  }

  try {
    const product = await prisma.product.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        stock: parsed.data.stock,
        categoryId: parsed.data.categoryId,
        imageUrl: parsed.data.imageUrl?.trim() || null,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (isForeignKeyConstraintError(error)) {
      return NextResponse.json({ error: "分类不存在" }, { status: 400 });
    }
    throw error;
  }
}
