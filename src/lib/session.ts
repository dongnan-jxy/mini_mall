import { compare, hash } from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import type { Role } from "@/lib/constants";

/** JWT 中携带的会话载荷 */
export type SessionPayload = {
  sub: string;
  role: Role;
  name: string;
};

/** 读取 JWT 签名密钥（AUTH_SECRET 必须在 .env 中配置） */
export function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("缺少 AUTH_SECRET 环境变量");
  }
  return new TextEncoder().encode(secret);
}

/** 使用 bcrypt 哈希密码 */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, 10);
}

/** 校验密码与哈希是否匹配 */
export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return compare(password, passwordHash);
}

/** 签发 HS256 JWT，默认 7 天有效 */
export async function signSession(
  payload: SessionPayload,
  expiresIn: string = "7d",
): Promise<string> {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getAuthSecret());
}

/** 验证 JWT，失败或过期返回 null */
export async function verifySession(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());

    if (
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      role: payload.role as Role,
      name: payload.name,
    };
  } catch {
    return null;
  }
}
