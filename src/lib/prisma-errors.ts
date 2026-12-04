import { Prisma } from "@prisma/client";

/** 判断是否为 Prisma 唯一约束冲突（P2002） */
export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
