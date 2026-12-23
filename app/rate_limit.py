import time
from collections import deque
from threading import Lock


class RateLimiter:
    """Allow `limit` events per key in `seconds`. Kept in memory, for a single server process."""

    def __init__(self, limit: int, seconds: int) -> None:
        self.limit = limit
        self.seconds = seconds
        self._events: dict[str, deque[float]] = {}
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        """Record an event, or return False when the key is over its limit."""
        now = time.monotonic()
        with self._lock:
            self._drop_old(now)
            events = self._events.setdefault(key, deque())
            if len(events) >= self.limit:
                return False
            events.append(now)
            return True

    def reset(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)

    def _drop_old(self, now: float) -> None:
        for key, events in list(self._events.items()):
            while events and events[0] <= now - self.seconds:
                events.popleft()
            if not events:
                del self._events[key]
