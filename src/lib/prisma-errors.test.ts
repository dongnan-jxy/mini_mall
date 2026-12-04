import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Prisma } from "@prisma/client";
import { isUniqueConstraintError } from "@/lib/prisma-errors";

describe("isUniqueConstraintError", () => {
  it("识别 P2002 唯一约束错误", () => {
    const error = new Prisma.PrismaClientKnownRequestError("duplicate", {
      code: "P2002",
      clientVersion: "5.22.0",
    });
    assert.equal(isUniqueConstraintError(error), true);
  });

  it("其他错误返回 false", () => {
    assert.equal(isUniqueConstraintError(new Error("boom")), false);
    assert.equal(isUniqueConstraintError(null), false);
  });
});
