import type { AssistantProduct } from "@/lib/assistant";

export type AssistantHistoryEntry = {
  role: "user" | "assistant";
  content: string;
  products?: AssistantProduct[];
};

export type AssistantHistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_CONTENT_LENGTH = 2000;
const MAX_TOTAL_LENGTH = 12_000;
const MAX_PRODUCT_REFS = 6;

/**
 * 构造发给服务端的历史。
 *
 * 助手消息会附带上一轮商品 ID，保证「把第二个加入购物车」这类追问
 * 能直接使用工具结果里的 ID；价格与库存仍由工具重新校验。
 * 同时对齐服务端限制：单条 ≤2000 字、总计 ≤12000 字，
 * 超出时从最旧的消息开始丢弃，保留最新一轮。
 */
export function buildAssistantHistory(
  entries: AssistantHistoryEntry[],
  limit = 10,
): AssistantHistoryMessage[] {
  const selected = entries.slice(-limit).map((entry) => {
    let content = entry.content.slice(0, MAX_CONTENT_LENGTH);

    if (entry.role === "assistant" && entry.products?.length) {
      const refs = entry.products
        .slice(0, MAX_PRODUCT_REFS)
        .map(
          (product, index) => `${index + 1}. ${product.name}（ID: ${product.id}）`,
        )
        .join("；");
      const suffix = `\n\n[上一轮推荐商品：${refs}]`;
      const text = content.slice(
        0,
        Math.max(0, MAX_CONTENT_LENGTH - suffix.length),
      );
      content = `${text}${suffix}`.slice(0, MAX_CONTENT_LENGTH);
    }

    return { role: entry.role, content };
  });

  let total = selected.reduce(
    (sum, message) => sum + message.content.length,
    0,
  );
  while (total > MAX_TOTAL_LENGTH && selected.length > 1) {
    const removed = selected.shift();
    total -= removed?.content.length ?? 0;
  }

  return selected;
}
