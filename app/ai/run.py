import asyncio
import logging
import threading
from functools import lru_cache

from pydantic_ai import Agent
from pydantic_ai.exceptions import (
    ModelConnectionError,
    ModelRateLimitError,
    ModelServerError,
    ModelUnavailableError,
)

from app.ai.context import ClinicContext

logger = logging.getLogger(__name__)

TEMPORARY_ERRORS = (
    ModelConnectionError,
    ModelRateLimitError,
    ModelServerError,
    ModelUnavailableError,
)
RETRY_WAITS = (1, 3)
MAX_WAIT = 5


_loop_lock = threading.Lock()


@lru_cache
def _loop() -> asyncio.AbstractEventLoop:
    loop = asyncio.new_event_loop()
    threading.Thread(target=loop.run_forever, name="ai-loop", daemon=True).start()
    return loop


async def _run_with_retry[T](agent: Agent[ClinicContext, T], prompt: str, clinic: ClinicContext) -> T:
    for wait in (*RETRY_WAITS, None):
        try:
            return (await agent.run(prompt, deps=clinic)).output
        except TEMPORARY_ERRORS as exc:
            if wait is None or (exc.retry_after or 0) > MAX_WAIT:
                raise
            wait = max(wait, exc.retry_after or 0)
            logger.warning("Model call failed (%s), retrying in %ss", type(exc).__name__, wait)
            await asyncio.sleep(wait)


def run_agent[T](agent: Agent[ClinicContext, T], prompt: str, clinic: ClinicContext) -> T:
    """Run an agent from any thread, retrying temporary provider errors.

    Every call shares one event loop. The model's HTTP connections belong to the loop
    that opened them, so a loop per request thread would break when they are reused.
    """
    with _loop_lock:
        loop = _loop()
    return asyncio.run_coroutine_threadsafe(_run_with_retry(agent, prompt, clinic), loop).result()
