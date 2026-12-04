"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import AssistantProductCard from "@/components/assistant/AssistantProductCard";
import { safeFetch } from "@/lib/client-fetch";
import type { AssistantProduct } from "@/lib/assistant";
import { buildAssistantHistory } from "@/lib/assistant-history";

type ChatEntry = {
  role: "user" | "assistant";
  content: string;
  products?: AssistantProduct[];
};

type AssistantApiResponse = {
  reply: string;
  products?: AssistantProduct[];
  cartChanged?: boolean;
};

const MAX_HISTORY_SENT = 10;
const MAX_STORED_MESSAGES = 50;
const HIDDEN_PREFIXES = ["/login", "/register", "/admin"];

export default function ShoppingAssistant() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const hidden = HIDDEN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  useEffect(() => {
    if (open) {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    }
  }, [messages, loading, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  if (hidden) {
    return null;
  }

  async function send() {
    const content = input.trim();
    if (!content || loading) {
      return;
    }

    setError("");
    setNeedsLogin(false);

    const nextMessages = [
      ...messages,
      { role: "user" as const, content },
    ].slice(-MAX_STORED_MESSAGES);

    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    const history = buildAssistantHistory(nextMessages, MAX_HISTORY_SENT);

    const result = await safeFetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history }),
    });

    if (!result.ok) {
      setError(result.message);
      setLoading(false);
      return;
    }

    const response = result.response;

    if (response.status === 401) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }

    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      setError(
        retryAfter
          ? `发送太频繁，请 ${retryAfter} 秒后再试`
          : "发送太频繁，请稍后再试",
      );
      setLoading(false);
      return;
    }

    if (!response.ok) {
      setError("导购助手暂时不可用，请稍后再试");
      setLoading(false);
      return;
    }

    const body = (await response
      .json()
      .catch(() => null)) as AssistantApiResponse | null;
    if (!body || typeof body.reply !== "string") {
      setError("导购助手返回了无法识别的结果");
      setLoading(false);
      return;
    }

    const products = Array.isArray(body.products)
      ? body.products.slice(0, 6)
      : [];

    setMessages((current) =>
      [
        ...current,
        { role: "assistant" as const, content: body.reply, products },
      ].slice(-MAX_STORED_MESSAGES),
    );
    setLoading(false);

    if (body.cartChanged) {
      router.refresh();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // 中文输入法组词时按 Enter 是选词，不应发送消息
    if (event.nativeEvent.isComposing) {
      return;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-label="打开 AI 导购"
          className="fixed bottom-4 right-4 z-50 rounded-full bg-brand px-4 py-3 text-sm font-medium text-white shadow-lg transition hover:bg-brand-dark"
        >
          AI 导购
        </button>
      ) : null}

      {open ? (
        <section
          role="dialog"
          aria-modal={false}
          aria-label="AI 导购"
          className="fixed inset-0 z-50 flex flex-col bg-background sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[min(70vh,560px)] sm:w-[min(92vw,380px)] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-zinc-200 sm:shadow-2xl dark:sm:border-zinc-800"
        >
          <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div>
              <h2 className="font-semibold">AI 导购</h2>
              <p className="text-xs text-zinc-500">
                基于商品接口的智能推荐
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="关闭 AI 导购"
              className="rounded-lg px-2 py-1 text-xl leading-none text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            >
              ×
            </button>
          </header>

          <div
            ref={listRef}
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-3"
          >
            {messages.length === 0 ? (
              <div className="rounded-xl bg-brand-light p-3 text-sm text-zinc-700 dark:text-zinc-200">
                <p className="font-medium">想找点什么？</p>
                <p className="mt-1 text-xs">
                  试试「推荐 500 元以内的数码产品」或「我购物车有什么」。
                </p>
              </div>
            ) : null}

            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className="w-full">
                <div
                  className={
                    message.role === "user"
                      ? "flex justify-end"
                      : "flex justify-start"
                  }
                >
                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[85%] rounded-2xl bg-brand px-3 py-2 text-sm text-white"
                        : "max-w-[85%] rounded-2xl bg-zinc-100 px-3 py-2 text-sm text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100"
                    }
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                </div>

                {message.products && message.products.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {message.products.map((product) => (
                      <AssistantProductCard
                        key={product.id}
                        product={product}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ))}

            {loading ? (
              <p className="text-sm text-zinc-500">正在挑选...</p>
            ) : null}
          </div>

          <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
            {error ? <p className="mb-2 text-sm text-red-600">{error}</p> : null}
            {needsLogin ? (
              <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-300">
                请先{" "}
                <Link
                  href={`/login?next=${encodeURIComponent(pathname)}`}
                  className="text-brand underline"
                >
                  登录
                </Link>{" "}
                后使用导购助手。
              </p>
            ) : null}

            <div className="flex items-end gap-2">
              <label htmlFor="assistant-input" className="sr-only">
                输入导购问题
              </label>
              <textarea
                id="assistant-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                maxLength={2000}
                placeholder="问点什么..."
                disabled={loading}
                className="min-h-[44px] flex-1 resize-none rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={loading || !input.trim()}
                className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                发送
              </button>
            </div>
            <p className="mt-1 text-right text-[11px] text-zinc-400">
              Enter 发送，Shift+Enter 换行
            </p>
          </div>
        </section>
      ) : null}
    </>
  );
}
