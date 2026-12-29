from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from routing.services.geocoding import GeocodingError, geocode_one
from routing.services.recommendation import rank_routes, summarize_route_risk
from routing.services.risk_engine import classify_checkpoint
from routing.services.route_service import (
    RoutingError,
    fetch_driving_routes,
    sample_checkpoints,
)
from routing.services.weather_service import (
    WeatherError,
    fetch_forecast_batch,
    weather_at_time,
)


ROUTE_COLORS = ["#2dd4bf", "#fbbf24", "#c084fc"]


def _parse_departure(value: str) -> datetime:
    raw = value.strip()
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    dt = datetime.fromisoformat(raw)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def plan_trip(
    origin_query: str,
    destination_query: str,
    departure_iso: str,
    load_lb: float,
    interval_miles: int,
) -> dict[str, Any]:
    origin = geocode_one(origin_query)
    destination = geocode_one(destination_query)
    departure = _parse_departure(departure_iso)

    routes = fetch_driving_routes(origin, destination, max_routes=3)

    all_points: list[tuple[float, float]] = []
    for route in routes:
        checkpoints = sample_checkpoints(
            route["geometry"],
            interval_miles=interval_miles,
            duration_seconds=route["duration_seconds"],
            departure=departure,
        )
        route["checkpoints"] = checkpoints
        for cp in checkpoints:
            all_points.append((cp["lat"], cp["lon"]))

        # Corridor samples for the heatmap: denser than checkpoints, shared cache.
        step = max(1, len(route["geometry"]) // 40)
        for coord in route["geometry"][::step]:
            all_points.append((coord[1], coord[0]))

    forecasts = fetch_forecast_batch(all_points)

    for route in routes:
        for cp in route["checkpoints"]:
            key = (round(cp["lat"], 2), round(cp["lon"], 2))
            series = forecasts.get(key) or []
            eta = datetime.fromisoformat(cp["eta_iso"].replace("Z", "+00:00"))
            if eta.tzinfo is None:
                eta = eta.replace(tzinfo=timezone.utc)
            sample = weather_at_time(series, eta)
            if sample:
                wind = sample["wind_mph"]
                rain = sample["rain_in_hr"]
                snow = sample["snow_in_hr"]
            else:
                wind = rain = snow = None

            risk = classify_checkpoint(wind, rain, snow, load_lb)
            cp.update(
                {
                    "wind_mph": wind,
                    "rain_in_hr": rain,
                    "snow_in_hr": snow,
                    **risk,
                }
            )

        stats = summarize_route_risk(route["checkpoints"], route["duration_seconds"])
        route.update(stats)
        route["color"] = ROUTE_COLORS[int(route["id"].split("-")[1]) - 1]

    ranked = rank_routes(routes)

    heatmap = _build_heatmap(routes, forecasts, departure)
    warnings = []
    if ranked["all_routes_unsafe"]:
        warnings.append(ranked["recommendation_note"])
    if any(r.get("unknown_miles", 0) > 0 for r in ranked["routes"]):
        warnings.append(
            "Some checkpoints have incomplete forecast coverage. Missing weather is "
            "classified as Unknown, not Low risk."
        )

    for route in ranked["routes"]:
        route.pop("geometry", None)

    return {
        "origin": origin,
        "destination": destination,
        "departure": departure.replace(microsecond=0).isoformat(),
        "load_lb": load_lb,
        "interval_miles": interval_miles,
        "recommended_route_id": ranked["recommended_route_id"],
        "all_routes_unsafe": ranked["all_routes_unsafe"],
        "recommendation_note": ranked["recommendation_note"],
        "warnings": warnings,
        "routes": ranked["routes"],
        "heatmap": heatmap,
    }


def _build_heatmap(routes: list[dict], forecasts: dict, departure: datetime) -> dict[str, Any]:
    points = []
    seen = set()
    for route in routes:
        step = max(1, len(route["geometry_latlng"]) // 36)
        for lat, lon in route["geometry_latlng"][::step]:
            key = (round(lat, 2), round(lon, 2))
            if key in seen:
                continue
            seen.add(key)
            series = forecasts.get(key) or []
            hourly = []
            for hour in range(0, 49):
                when = datetime.now(timezone.utc) + timedelta(hours=hour)
                sample = weather_at_time(series, when)
                hourly.append(
                    {
                        "hour_offset": hour,
                        "wind_mph": None if not sample else sample["wind_mph"],
                        "rain_in_hr": None if not sample else sample["rain_in_hr"],
                        "snow_in_hr": None if not sample else sample["snow_in_hr"],
                    }
                )
            points.append({"lat": key[0], "lon": key[1], "hourly": hourly})

    return {
        "horizon_hours": 48,
        "reference": "hours_from_now",
        "note": (
            "Heatmap values are Open-Meteo hourly forecasts at sampled corridor "
            "points. Intensities between sample points are visual approximations."
        ),
        "points": points,
        "generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "departure": departure.replace(microsecond=0).isoformat(),
    }
