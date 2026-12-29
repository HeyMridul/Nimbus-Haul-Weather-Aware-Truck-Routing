"""Simple in-process TTL cache to reduce repeated geocode/weather calls."""

from __future__ import annotations

import threading
import time
from typing import Any


class TTLCache:
    def __init__(self, ttl_seconds: int = 300, max_items: int = 512):
        self.ttl_seconds = ttl_seconds
        self.max_items = max_items
        self._data: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Any | None:
        now = time.time()
        with self._lock:
            item = self._data.get(key)
            if not item:
                return None
            expires_at, value = item
            if expires_at < now:
                self._data.pop(key, None)
                return None
            return value

    def set(self, key: str, value: Any) -> None:
        now = time.time()
        with self._lock:
            if len(self._data) >= self.max_items:
                expired = [k for k, (exp, _) in self._data.items() if exp < now]
                for k in expired:
                    self._data.pop(k, None)
                if len(self._data) >= self.max_items:
                    oldest_key = min(self._data, key=lambda k: self._data[k][0])
                    self._data.pop(oldest_key, None)
            self._data[key] = (now + self.ttl_seconds, value)


geocode_cache = TTLCache(ttl_seconds=600, max_items=256)
weather_cache = TTLCache(ttl_seconds=900, max_items=256)
