import { NextResponse } from "next/server";
import { getAdminOrResponse } from "@/lib/admin";
import { prisma } from "@/lib/db";
import {
  isForeignKeyConstraintError,
  isRecordNotFoundError,
} from "@/lib/prisma-errors";
import { adminProductSchema } from "@/lib/validators";

/** 后台商品详情 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { category: { select: { id: true, name: true, slug: true } } },
  });

  if (!product) {
    return NextResponse.json({ error: "商品不存在" }, { status: 404 });
  }

  return NextResponse.json({ product });
}

/** 后台更新商品 */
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
  const parsed = adminProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const existing = await prisma.product.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "商品不存在" }, { status: 404 });
  }

  const category = await prisma.category.findUnique({
    where: { id: parsed.data.categoryId },
    select: { id: true },
  });
  if (!category) {
    return NextResponse.json({ error: "分类不存在" }, { status: 400 });
  }

  try {
    const product = await prisma.product.update({
      where: { id },
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        stock: parsed.data.stock,
        categoryId: parsed.data.categoryId,
        imageUrl: parsed.data.imageUrl?.trim() || null,
      },
    });

    return NextResponse.json({ product });
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      return NextResponse.json({ error: "商品不存在" }, { status: 404 });
    }
    if (isForeignKeyConstraintError(error)) {
      return NextResponse.json({ error: "分类不存在" }, { status: 400 });
    }
    throw error;
  }
}

/** 后台删除商品（历史订单保留快照） */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const { id } = await params;
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "商品不存在" }, { status: 404 });
  }

  try {
    await prisma.product.delete({ where: { id } });
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      return NextResponse.json({ error: "商品不存在" }, { status: 404 });
    }
    throw error;
  }

  return NextResponse.json({ ok: true });
}
