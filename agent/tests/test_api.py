from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.config import Settings
from app.llm import AgentLLMError, AgentSessionError, AgentTimeoutError
from app.main import create_app
from app.models import ChatResponse, ProductCard

VALID_HEADERS = {
    "X-Internal-Token": "secret",
    "Cookie": "minimall_session=t",
}


def make_settings() -> Settings:
    return Settings(
        llm_base_url="http://llm.test",
        llm_api_key="key",
        llm_model="model",
        mini_mall_base_url="http://mall.test",
        agent_internal_secret="secret",
    )


class FakeRunner:
    def __init__(self, result: ChatResponse | None = None, error: Exception | None = None):
        self._result = result
        self._error = error
        self.calls: list[tuple[Any, str]] = []

    async def run(self, messages: Any, cookie: str) -> ChatResponse:
        self.calls.append((messages, cookie))
        if self._error is not None:
            raise self._error
        assert self._result is not None
        return self._result

    async def aclose(self) -> None:
        pass


def make_client(runner: FakeRunner) -> TestClient:
    return TestClient(create_app(make_settings(), runner=runner))


def payload() -> dict[str, Any]:
    return {"messages": [{"role": "user", "content": "推荐耳机"}]}


def test_health():
    with make_client(FakeRunner(ChatResponse(reply="ok"))) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_missing_internal_token_is_forbidden():
    with make_client(FakeRunner(ChatResponse(reply="ok"))) as client:
        response = client.post("/chat", json=payload(), headers={"Cookie": "minimall_session=t"})

    assert response.status_code == 403


def test_wrong_internal_token_is_forbidden():
    headers = {"X-Internal-Token": "wrong", "Cookie": "minimall_session=t"}
    with make_client(FakeRunner(ChatResponse(reply="ok"))) as client:
        response = client.post("/chat", json=payload(), headers=headers)

    assert response.status_code == 403


def test_missing_session_cookie_is_unauthorized():
    headers = {"X-Internal-Token": "secret"}
    with make_client(FakeRunner(ChatResponse(reply="ok"))) as client:
        response = client.post("/chat", json=payload(), headers=headers)

    assert response.status_code == 401


def test_invalid_payload_is_rejected():
    with make_client(FakeRunner(ChatResponse(reply="ok"))) as client:
        response = client.post(
            "/chat",
            json={"messages": [{"role": "assistant", "content": "last"}]},
            headers=VALID_HEADERS,
        )

    assert response.status_code == 422


def test_happy_path_serializes_aliases():
    runner = FakeRunner(
        ChatResponse(
            reply="推荐这款",
            products=[
                ProductCard(
                    id="p1",
                    name="降噪耳机",
                    price=29900,
                    imageUrl="/images/a.svg",
                    stock=5,
                )
            ],
            tool_calls=["search_products"],
            cart_changed=True,
        )
    )

    with make_client(runner) as client:
        response = client.post("/chat", json=payload(), headers=VALID_HEADERS)

    assert response.status_code == 200
    body = response.json()
    assert body["reply"] == "推荐这款"
    assert body["toolCalls"] == ["search_products"]
    assert body["cartChanged"] is True
    assert body["products"][0]["imageUrl"] == "/images/a.svg"
    assert runner.calls[0][1] == "minimall_session=t"


def test_session_error_maps_to_401():
    with make_client(FakeRunner(error=AgentSessionError())) as client:
        response = client.post("/chat", json=payload(), headers=VALID_HEADERS)

    assert response.status_code == 401


def test_timeout_maps_to_504():
    with make_client(FakeRunner(error=AgentTimeoutError())) as client:
        response = client.post("/chat", json=payload(), headers=VALID_HEADERS)

    assert response.status_code == 504


def test_llm_error_maps_to_502():
    with make_client(FakeRunner(error=AgentLLMError())) as client:
        response = client.post("/chat", json=payload(), headers=VALID_HEADERS)

    assert response.status_code == 502
