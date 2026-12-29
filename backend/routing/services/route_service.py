from __future__ import annotations

import math
from datetime import datetime, timedelta
from typing import Any

import requests
from django.conf import settings

from routing.services.units import meters_to_miles, miles_to_meters


class RoutingError(Exception):
    pass


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _cumulative_distances(coords: list[list[float]]) -> list[float]:
    distances = [0.0]
    total = 0.0
    for i in range(1, len(coords)):
        lon1, lat1 = coords[i - 1]
        lon2, lat2 = coords[i]
        total += haversine_meters(lat1, lon1, lat2, lon2)
        distances.append(total)
    return distances


def interpolate_along_route(coords: list[list[float]], target_meters: float) -> tuple[float, float]:
    if not coords:
        raise RoutingError("Route geometry is empty.")
    distances = _cumulative_distances(coords)
    if target_meters <= 0:
        lon, lat = coords[0]
        return lat, lon
    if target_meters >= distances[-1]:
        lon, lat = coords[-1]
        return lat, lon

    for i in range(1, len(distances)):
        if distances[i] >= target_meters:
            span = distances[i] - distances[i - 1]
            ratio = 0 if span == 0 else (target_meters - distances[i - 1]) / span
            lon1, lat1 = coords[i - 1]
            lon2, lat2 = coords[i]
            lat = lat1 + (lat2 - lat1) * ratio
            lon = lon1 + (lon2 - lon1) * ratio
            return lat, lon
    lon, lat = coords[-1]
    return lat, lon


def sample_checkpoints(
    coords: list[list[float]],
    interval_miles: float,
    duration_seconds: float,
    departure: datetime,
) -> list[dict[str, Any]]:
    distances = _cumulative_distances(coords)
    total_meters = distances[-1] if distances else 0.0
    total_miles = meters_to_miles(total_meters)
    interval_meters = miles_to_meters(interval_miles)

    sample_meters = [0.0]
    current = interval_meters
    while current < total_meters:
        sample_meters.append(current)
        current += interval_meters
    if not sample_meters or abs(sample_meters[-1] - total_meters) > 50:
        sample_meters.append(total_meters)

    checkpoints = []
    for index, meters in enumerate(sample_meters):
        lat, lon = interpolate_along_route(coords, meters)
        miles_from_origin = meters_to_miles(meters)
        progress = 0 if total_meters == 0 else meters / total_meters
        eta = departure + timedelta(seconds=duration_seconds * progress)

        prev_meters = sample_meters[index - 1] if index > 0 else 0.0
        segment_miles = meters_to_miles(meters - prev_meters)
        if index == 0:
            segment_miles = 0.0

        checkpoints.append(
            {
                "index": index,
                "lat": round(lat, 6),
                "lon": round(lon, 6),
                "miles_from_origin": round(miles_from_origin, 2),
                "segment_miles": round(segment_miles, 2),
                "eta_iso": eta.replace(microsecond=0).isoformat(),
            }
        )

    # Assign remaining miles after the last sampled interior point so
    # risk-miles reflect actual route length, not checkpoint count.
    if checkpoints:
        covered = sum(cp["segment_miles"] for cp in checkpoints)
        remainder = round(total_miles - covered, 2)
        if remainder > 0:
            checkpoints[-1]["segment_miles"] = round(
                checkpoints[-1]["segment_miles"] + remainder, 2
            )

    return checkpoints


def fetch_driving_routes(origin: dict, destination: dict, max_routes: int = 3) -> list[dict[str, Any]]:
    coord_path = f"{origin['lon']},{origin['lat']};{destination['lon']},{destination['lat']}"
    url = f"{settings.OSRM_BASE_URL.rstrip('/')}/route/v1/driving/{coord_path}"
    params = {
        "alternatives": "3",
        "overview": "full",
        "geometries": "geojson",
        "steps": "false",
    }

    try:
        response = requests.get(url, params=params, timeout=20)
        response.raise_for_status()
        payload = response.json()
    except requests.RequestException as exc:
        raise RoutingError("Routing service is temporarily unavailable.") from exc

    if payload.get("code") != "Ok" or not payload.get("routes"):
        raise RoutingError("No driving routes were found between these locations.")

    unique_routes = []
    seen = set()
    names = ["Primary Route", "Alternate A", "Alternate B"]

    for raw in payload["routes"]:
        geometry = raw.get("geometry") or {}
        coords = geometry.get("coordinates") or []
        if len(coords) < 2:
            continue
        distance = float(raw.get("distance") or 0)
        duration = float(raw.get("duration") or 0)
        signature = (
            round(distance / 50) * 50,
            round(duration / 30) * 30,
            round(coords[len(coords) // 2][0], 3),
            round(coords[len(coords) // 2][1], 3),
        )
        if signature in seen:
            continue
        seen.add(signature)
        unique_routes.append(
            {
                "distance_meters": distance,
                "duration_seconds": duration,
                "geometry": [[c[0], c[1]] for c in coords],
            }
        )
        if len(unique_routes) >= max_routes:
            break

    if not unique_routes:
        raise RoutingError("Routing returned empty geometry.")

    for index, route in enumerate(unique_routes):
        route["id"] = f"route-{index + 1}"
        route["name"] = names[index] if index < len(names) else f"Route {index + 1}"
        route["distance_miles"] = round(meters_to_miles(route["distance_meters"]), 2)
        route["duration_minutes"] = round(route["duration_seconds"] / 60, 1)
        route["geometry_latlng"] = [[lat, lon] for lon, lat in route["geometry"]]

    return unique_routes
