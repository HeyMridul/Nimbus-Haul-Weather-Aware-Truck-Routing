from __future__ import annotations

import logging

import requests
from django.conf import settings

from routing.services.cache import geocode_cache

logger = logging.getLogger(__name__)


class GeocodingError(Exception):
    pass


def search_locations(query: str, limit: int = 5) -> list[dict]:
    query = (query or "").strip()
    if len(query) < 2:
        return []

    cache_key = f"{query.lower()}|{limit}"
    cached = geocode_cache.get(cache_key)
    if cached is not None:
        return cached

    url = f"{settings.NOMINATIM_BASE_URL.rstrip('/')}/search"
    try:
        response = requests.get(
            url,
            params={
                "q": query,
                "format": "json",
                "addressdetails": 1,
                "limit": limit,
            },
            headers={"User-Agent": settings.NOMINATIM_USER_AGENT},
            timeout=12,
        )
        response.raise_for_status()
        payload = response.json()
    except requests.RequestException as exc:
        logger.exception("Nominatim search failed")
        raise GeocodingError("Location search is temporarily unavailable.") from exc

    results = []
    for item in payload:
        try:
            results.append(
                {
                    "label": item.get("display_name"),
                    "lat": float(item["lat"]),
                    "lon": float(item["lon"]),
                    "type": item.get("type"),
                }
            )
        except (KeyError, TypeError, ValueError):
            continue

    geocode_cache.set(cache_key, results)
    return results


def geocode_one(query: str) -> dict:
    results = search_locations(query, limit=1)
    if not results:
        raise GeocodingError(f"Could not find a location for '{query}'.")
    return results[0]
