"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { safeFetch } from "@/lib/client-fetch";

/** 退出登录按钮 */
export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    const result = await safeFetch("/api/auth/logout", { method: "POST" });
    setLoading(false);

    if (!result.ok) {
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 transition hover:border-brand hover:text-brand disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300"
    >
      {loading ? "退出中..." : "退出"}
    </button>
  );
}
