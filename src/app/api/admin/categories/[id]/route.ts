import { NextResponse } from "next/server";
import { getAdminOrResponse } from "@/lib/admin";
import { prisma } from "@/lib/db";
import {
  isForeignKeyConstraintError,
  isRecordNotFoundError,
} from "@/lib/prisma-errors";

/** 后台删除分类（分类下仍有商品时拒绝） */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await getAdminOrResponse();
  if (!user) {
    return response;
  }

  const { id } = await params;
  const category = await prisma.category.findUnique({
    where: { id },
    select: { id: true, _count: { select: { products: true } } },
  });

  if (!category) {
    return NextResponse.json({ error: "分类不存在" }, { status: 404 });
  }
  if (category._count.products > 0) {
    return NextResponse.json(
      { error: "该分类下仍有商品，无法删除" },
      { status: 409 },
    );
  }

  try {
    await prisma.category.delete({ where: { id } });
  } catch (error) {
    if (isForeignKeyConstraintError(error)) {
      return NextResponse.json(
        { error: "该分类下仍有商品，无法删除" },
        { status: 409 },
      );
    }
    if (isRecordNotFoundError(error)) {
      return NextResponse.json({ error: "分类不存在" }, { status: 404 });
    }
    throw error;
  }

  return NextResponse.json({ ok: true });
}
