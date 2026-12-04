"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { safeFetch } from "@/lib/client-fetch";
import { sanitizeNextPath } from "@/lib/safe-redirect";

/** 登录 / 注册共用表单 */
export default function AuthForm({
  mode,
  next,
}: {
  mode: "login" | "register";
  next?: string;
}) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
    const payload = isRegister
      ? { name, email, password }
      : { email, password };

    const result = await safeFetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!result.ok) {
      setError(result.message);
      setLoading(false);
      return;
    }

    const response = result.response;

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "操作失败，请重试");
      setLoading(false);
      return;
    }

    router.push(sanitizeNextPath(next));
    router.refresh();
  }

  const safeNext = sanitizeNextPath(next);
  const switchHref = `${isRegister ? "/login" : "/register"}${
    safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : ""
  }`;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
    >
      <h1 className="text-2xl font-bold">
        {isRegister ? "注册账号" : "登录 Mini Mall"}
      </h1>

      {isRegister ? (
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
            姓名
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 outline-none transition focus:border-brand dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
      ) : null}

      <label className="block text-sm">
        <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
          邮箱
        </span>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 outline-none transition focus:border-brand dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      <label className="block text-sm">
        <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
          密码
        </span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          minLength={isRegister ? 6 : 1}
          className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 outline-none transition focus:border-brand dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <button
        type="submit"
        disabled={loading}
        className="h-11 w-full rounded-xl bg-brand font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {loading ? "提交中..." : isRegister ? "注册" : "登录"}
      </button>

      <p className="text-center text-sm text-zinc-500">
        {isRegister ? "已有账号？" : "还没有账号？"}
        <Link href={switchHref} className="ml-1 text-brand hover:underline">
          {isRegister ? "去登录" : "去注册"}
        </Link>
      </p>
    </form>
  );
}
