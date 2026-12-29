from datetime import datetime, timezone

import requests
from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from routing.services.geocoding import GeocodingError, search_locations
from routing.services.planner import plan_trip
from routing.services.route_service import RoutingError
from routing.services.weather_service import WeatherError

ALLOWED_INTERVALS = {10, 25, 50}


def _error(message: str, http_status=status.HTTP_400_BAD_REQUEST, extra=None):
    payload = {"error": message}
    if extra:
        payload.update(extra)
    return Response(payload, status=http_status)

@api_view(["GET", "HEAD"])
def root_view(request):
    return Response(
        {
            "name": "Nimbus Haul API",
            "ok": True,
            "health": "/api/health",
            "geocode": "/api/geocode?q=",
            "plan_route": "POST /api/plan-route",
        }
    )

@api_view(["GET"])
def geocode_view(request):
    query = request.query_params.get("q", "")
    try:
        results = search_locations(query, limit=6)
    except GeocodingError as exc:
        return _error(str(exc), status.HTTP_502_BAD_GATEWAY)
    return Response({"results": results})


@api_view(["POST"])
def plan_route_view(request):
    data = request.data or {}
    origin = str(data.get("origin") or "").strip()
    destination = str(data.get("destination") or "").strip()
    departure = str(data.get("departure") or "").strip()
    interval = data.get("interval_miles")
    load = data.get("load_lb")

    if not origin or not destination:
        return _error("Origin and destination are required.")
    if origin.lower() == destination.lower():
        return _error("Origin and destination must be different.")
    if not departure:
        return _error("Departure date and time are required.")

    try:
        datetime.fromisoformat(departure.replace("Z", "+00:00"))
    except ValueError:
        return _error("Departure must be a valid ISO-8601 datetime.")

    try:
        interval = int(interval)
    except (TypeError, ValueError):
        return _error("Checkpoint interval must be 10, 25, or 50 miles.")
    if interval not in ALLOWED_INTERVALS:
        return _error("Checkpoint interval must be 10, 25, or 50 miles.")

    try:
        load = float(load)
    except (TypeError, ValueError):
        return _error("Load weight must be a number in pounds.")
    if load < 0 or load > 120_000:
        return _error("Load weight must be between 0 and 120,000 lb.")

    try:
        result = plan_trip(origin, destination, departure, load, interval)
    except GeocodingError as exc:
        return _error(str(exc), status.HTTP_400_BAD_REQUEST)
    except RoutingError as exc:
        return _error(str(exc), status.HTTP_502_BAD_GATEWAY)
    except WeatherError as exc:
        return _error(str(exc), status.HTTP_502_BAD_GATEWAY)
    except Exception:
        return _error(
            "Unexpected error while planning the route.",
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return Response(result)


@api_view(["GET"])
def health_view(request):
    checks = {
        "api": {"ok": True, "detail": "Django API is running"},
        "osrm": _probe(f"{settings.OSRM_BASE_URL.rstrip('/')}/route/v1/driving/0,0;0.1,0.1", {"overview": "false"}),
        "open_meteo": _probe(
            settings.OPEN_METEO_BASE_URL,
            {"latitude": 40.7, "longitude": -74.0, "current": "temperature_2m"},
        ),
        "nominatim": _probe(
            f"{settings.NOMINATIM_BASE_URL.rstrip('/')}/status",
            {},
            headers={"User-Agent": settings.NOMINATIM_USER_AGENT},
        ),
    }
    overall = all(item["ok"] for item in checks.values())
    return Response(
        {
            "ok": overall,
            "time": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
            "services": checks,
        }
    )


def _probe(url: str, params: dict, headers: dict | None = None) -> dict:
    try:
        response = requests.get(url, params=params, headers=headers, timeout=8)
        ok = response.status_code < 500
        return {"ok": ok, "detail": f"HTTP {response.status_code}"}
    except requests.RequestException as exc:
        return {"ok": False, "detail": str(exc)}
