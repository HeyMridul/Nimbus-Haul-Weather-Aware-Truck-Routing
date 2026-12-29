from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

import requests
from django.conf import settings

from routing.services.cache import weather_cache
from routing.services.units import cm_to_inches, kmh_to_mph, mm_to_inches

logger = logging.getLogger(__name__)

HOURLY_VARS = "wind_speed_10m,precipitation,rain,snowfall"


class WeatherError(Exception):
    pass


def _round_coord(value: float) -> float:
    return round(float(value), 2)


def _parse_iso(value: str) -> datetime:
    if value.endswith("Z"):
        value = value[:-1] + "+00:00"
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _extract_series(block: dict[str, Any]) -> list[dict[str, Any]]:
    hourly = block.get("hourly") or {}
    times = hourly.get("time") or []
    winds = hourly.get("wind_speed_10m") or [None] * len(times)
    rains = hourly.get("rain") or [None] * len(times)
    precip = hourly.get("precipitation") or [None] * len(times)
    snows = hourly.get("snowfall") or [None] * len(times)

    series = []
    for i, time_str in enumerate(times):
        rain_mm = rains[i] if i < len(rains) else None
        if rain_mm is None and i < len(precip):
            rain_mm = precip[i]
        snow_cm = snows[i] if i < len(snows) else None
        wind_kmh = winds[i] if i < len(winds) else None
        series.append(
            {
                "time": time_str,
                "wind_mph": None if wind_kmh is None else round(kmh_to_mph(wind_kmh), 2),
                "rain_in_hr": None if rain_mm is None else round(mm_to_inches(rain_mm), 4),
                "snow_in_hr": None if snow_cm is None else round(cm_to_inches(snow_cm), 4),
            }
        )
    return series


def fetch_forecast_batch(points: list[tuple[float, float]], forecast_hours: int = 72) -> dict[tuple[float, float], list[dict]]:
    """Fetch hourly forecasts for unique rounded coordinates."""
    unique: dict[tuple[float, float], None] = {}
    for lat, lon in points:
        unique[(_round_coord(lat), _round_coord(lon))] = None

    result: dict[tuple[float, float], list[dict]] = {}
    missing: list[tuple[float, float]] = []
    for key in unique:
        cached = weather_cache.get(f"{key[0]},{key[1]}")
        if cached is not None:
            result[key] = cached
        else:
            missing.append(key)

    # Open-Meteo accepts comma-separated coordinates. Keep batches modest.
    batch_size = 20
    for i in range(0, len(missing), batch_size):
        batch = missing[i : i + batch_size]
        lats = ",".join(str(p[0]) for p in batch)
        lons = ",".join(str(p[1]) for p in batch)
        try:
            response = requests.get(
                settings.OPEN_METEO_BASE_URL,
                params={
                    "latitude": lats,
                    "longitude": lons,
                    "hourly": HOURLY_VARS,
                    "forecast_days": 4,
                    "timezone": "UTC",
                },
                timeout=25,
            )
            response.raise_for_status()
            payload = response.json()
        except requests.RequestException as exc:
            logger.exception("Open-Meteo request failed")
            raise WeatherError("Weather forecast service is temporarily unavailable.") from exc

        blocks = payload if isinstance(payload, list) else [payload]
        if len(blocks) != len(batch):
            # Fallback: fetch remaining points individually if batch shape is unexpected.
            for point in batch:
                if point in result:
                    continue
                single = requests.get(
                    settings.OPEN_METEO_BASE_URL,
                    params={
                        "latitude": point[0],
                        "longitude": point[1],
                        "hourly": HOURLY_VARS,
                        "forecast_days": 4,
                        "timezone": "UTC",
                    },
                    timeout=20,
                )
                single.raise_for_status()
                series = _extract_series(single.json())
                weather_cache.set(f"{point[0]},{point[1]}", series)
                result[point] = series
            continue

        for point, block in zip(batch, blocks):
            if isinstance(block, dict) and block.get("error"):
                logger.warning("Open-Meteo error for %s: %s", point, block.get("reason"))
                series = []
            else:
                series = _extract_series(block)
            weather_cache.set(f"{point[0]},{point[1]}", series)
            result[point] = series

    return result


def weather_at_time(series: list[dict[str, Any]], when: datetime) -> dict[str, Any] | None:
    if not series:
        return None
    when = when.astimezone(timezone.utc) if when.tzinfo else when.replace(tzinfo=timezone.utc)
    best = None
    best_delta = None
    for row in series:
        try:
            row_time = _parse_iso(row["time"])
        except (KeyError, ValueError):
            continue
        delta = abs((row_time - when).total_seconds())
        if best_delta is None or delta < best_delta:
            best = row
            best_delta = delta
    if best is None or best_delta is None:
        return None
    # Open-Meteo hourly data is valid near the hour; reject far mismatches.
    if best_delta > 90 * 60:
        return None
    return best
