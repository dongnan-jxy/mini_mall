import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAssistantHistory } from "@/lib/assistant-history";

const product = {
  id: "p1",
  name: "降噪耳机",
  price: 29900,
  imageUrl: "/images/a.svg",
  stock: 5,
};

describe("buildAssistantHistory", () => {
  it("给带商品的助手消息附加商品 ID", () => {
    const history = buildAssistantHistory([
      { role: "user", content: "推荐耳机" },
      { role: "assistant", content: "推荐这款", products: [product] },
      { role: "user", content: "把第一个加入购物车" },
    ]);

    assert.equal(history[0].content, "推荐耳机");
    assert.match(history[1].content, /ID: p1/);
    assert.match(history[1].content, /上一轮推荐商品/);
    assert.equal(history[2].content, "把第一个加入购物车");
  });

  it("没有商品时不改写助手消息", () => {
    const history = buildAssistantHistory([
      { role: "assistant", content: "你好" },
      { role: "user", content: "推荐耳机" },
    ]);

    assert.equal(history[0].content, "你好");
  });

  it("只保留最近 N 条", () => {
    const entries = Array.from({ length: 15 }, (_, index) => ({
      role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: `m${index}`,
    }));

    const history = buildAssistantHistory(entries, 10);

    assert.equal(history.length, 10);
    assert.equal(history[0].content, "m5");
  });

  it("单条内容不超过 2000 字", () => {
    const history = buildAssistantHistory([
      {
        role: "assistant",
        content: "a".repeat(2000),
        products: [product],
      },
    ]);

    assert.equal(history[0].content.length <= 2000, true);
    assert.match(history[0].content, /ID: p1/);
  });

  it("把超过 2000 字的助手回复截断", () => {
    const history = buildAssistantHistory([
      { role: "assistant", content: "a".repeat(4000) },
      { role: "user", content: "继续" },
    ]);

    assert.equal(history[0].content.length, 2000);
  });

  it("总长度超过 12000 时从最旧消息开始丢弃", () => {
    const entries = Array.from({ length: 10 }, (_, index) => ({
      role: index % 2 === 0 ? ("assistant" as const) : ("user" as const),
      content: "a".repeat(2000),
    }));

    const history = buildAssistantHistory(entries, 10);
    const total = history.reduce(
      (sum, message) => sum + message.content.length,
      0,
    );

    assert.equal(total <= 12_000, true);
    assert.equal(history.at(-1)?.role, "user");
    assert.equal(history.at(-1)?.content.length, 2000);
  });
});
