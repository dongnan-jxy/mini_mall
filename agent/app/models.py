from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class ChatMessage(BaseModel):
    """浏览器传来的单条对话，只允许 user / assistant。"""

    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def strip_content(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("消息不能为空")
        if len(stripped) > 2000:
            raise ValueError("单条消息最多 2000 个字符")
        return stripped


class ChatRequest(BaseModel):
    """与 Next.js 侧 assistantChatSchema 保持一致的二次校验。"""

    model_config = ConfigDict(extra="forbid")

    messages: list[ChatMessage] = Field(min_length=1, max_length=12)

    @model_validator(mode="after")
    def validate_messages(self) -> "ChatRequest":
        if self.messages[-1].role != "user":
            raise ValueError("最后一条消息必须来自用户")
        total = sum(len(message.content) for message in self.messages)
        if total > 12_000:
            raise ValueError("消息总长度超过限制")
        return self


class ProductCard(BaseModel):
    """返回给前端的商品摘要，只来自工具结果。"""

    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    price: int
    image_url: str | None = Field(default=None, alias="imageUrl")
    stock: int


class ChatResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    reply: str
    products: list[ProductCard] = Field(default_factory=list)
    tool_calls: list[str] = Field(default_factory=list, alias="toolCalls")
    cart_changed: bool = Field(default=False, alias="cartChanged")
