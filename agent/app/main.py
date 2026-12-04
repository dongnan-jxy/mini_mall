from __future__ import annotations

import hmac
import logging
from contextlib import asynccontextmanager
from http.cookies import CookieError, SimpleCookie

from fastapi import Depends, FastAPI, Header, HTTPException, Request

from app.config import SESSION_COOKIE_NAME, Settings
from app.llm import (
    AgentLLMError,
    AgentRunner,
    AgentSessionError,
    AgentTimeoutError,
    AgentUpstreamError,
)
from app.models import ChatRequest, ChatResponse

logger = logging.getLogger(__name__)


def _session_cookie_present(cookie_header: str) -> bool:
    jar = SimpleCookie()
    try:
        jar.load(cookie_header)
    except CookieError:
        return False
    morsel = jar.get(SESSION_COOKIE_NAME)
    return bool(morsel and morsel.value)


def create_app(
    settings: Settings | None = None,
    *,
    runner: AgentRunner | None = None,
) -> FastAPI:
    resolved = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        owned = False
        if app.state.runner is None:
            app.state.runner = AgentRunner(app.state.settings)
            owned = True
        try:
            yield
        finally:
            if owned:
                await app.state.runner.aclose()

    app = FastAPI(
        title="Mini Mall AI Agent",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )
    app.state.settings = resolved
    app.state.runner = runner

    def verify_internal_token(
        x_internal_token: str | None = Header(default=None, alias="X-Internal-Token"),
    ) -> None:
        expected = app.state.settings.agent_internal_secret
        if not x_internal_token or not hmac.compare_digest(
            x_internal_token.encode("utf-8"),
            expected.encode("utf-8"),
        ):
            raise HTTPException(status_code=403, detail="forbidden")

    @app.get("/health")
    async def health() -> dict[str, bool]:
        return {"ok": True}

    @app.post(
        "/chat",
        response_model=ChatResponse,
        response_model_by_alias=True,
    )
    async def chat(
        payload: ChatRequest,
        request: Request,
        _: None = Depends(verify_internal_token),
    ) -> ChatResponse:
        cookie_header = request.headers.get("cookie", "")
        if not _session_cookie_present(cookie_header):
            raise HTTPException(status_code=401, detail="未登录")

        agent_runner: AgentRunner = request.app.state.runner
        try:
            return await agent_runner.run(payload.messages, cookie_header)
        except AgentSessionError as exc:
            raise HTTPException(status_code=401, detail="未登录") from exc
        except AgentTimeoutError as exc:
            raise HTTPException(status_code=504, detail="timeout") from exc
        except (AgentLLMError, AgentUpstreamError) as exc:
            raise HTTPException(status_code=502, detail="upstream error") from exc
        except Exception as exc:  # noqa: BLE001 - 统一兜底，避免泄露内部细节
            logger.exception("agent run failed")
            raise HTTPException(status_code=502, detail="agent error") from exc

    return app


app = create_app()
