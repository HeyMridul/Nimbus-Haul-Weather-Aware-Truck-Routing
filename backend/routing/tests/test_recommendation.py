from routing.services.recommendation import rank_routes, summarize_route_risk
from routing.services.route_service import interpolate_along_route, sample_checkpoints
from datetime import datetime, timezone


def _route(rid, severe, high, avg, duration, no_travel=False):
    return {
        "id": rid,
        "name": rid,
        "severe_miles": severe,
        "high_miles": high,
        "average_risk": avg,
        "duration_seconds": duration,
        "has_no_travel": no_travel,
    }


def test_lexicographic_priority():
    routes = [
        _route("a", severe=10, high=0, avg=1.2, duration=100),
        _route("b", severe=2, high=40, avg=3.0, duration=500),
        _route("c", severe=2, high=5, avg=2.0, duration=300),
    ]
    result = rank_routes(routes)
    assert result["recommended_route_id"] == "c"


def test_tie_break_average_then_time():
    routes = [
        _route("slow", 0, 0, 1.5, 1000),
        _route("fast", 0, 0, 1.5, 400),
        _route("safer_avg", 0, 0, 1.1, 900),
    ]
    result = rank_routes(routes)
    assert result["recommended_route_id"] == "safer_avg"


def test_unsafe_excluded_when_alternative_exists():
    routes = [
        _route("unsafe", 0, 0, 1.0, 100, no_travel=True),
        _route("safe", 4, 4, 2.5, 800, no_travel=False),
    ]
    result = rank_routes(routes)
    assert result["recommended_route_id"] == "safe"
    assert result["all_routes_unsafe"] is False


def test_all_unsafe():
    routes = [
        _route("a", 0, 0, 1.0, 100, no_travel=True),
        _route("b", 0, 0, 1.0, 80, no_travel=True),
    ]
    result = rank_routes(routes)
    assert result["recommended_route_id"] is None
    assert result["all_routes_unsafe"] is True


def test_severe_miles_use_segment_length():
    checkpoints = [
        {"segment_miles": 10, "overall_risk": "low", "risk_score": 1},
        {"segment_miles": 25, "overall_risk": "severe", "risk_score": 4},
        {"segment_miles": 5, "overall_risk": "high", "risk_score": 3},
        {"segment_miles": 8, "overall_risk": "unknown", "risk_score": None},
    ]
    stats = summarize_route_risk(checkpoints, duration_seconds=3600)
    assert stats["severe_miles"] == 25
    assert stats["high_miles"] == 5
    assert stats["unknown_miles"] == 8
    assert stats["average_risk"] == round((10 * 1 + 25 * 4 + 5 * 3) / 40, 3)


def test_interpolate_and_sample_include_origin_and_destination():
    coords = [[-74.0, 40.7], [-74.1, 40.8], [-74.2, 40.9]]
    lat, lon = interpolate_along_route(coords, 0)
    assert (lat, lon) == (40.7, -74.0)
    departure = datetime(2026, 1, 1, tzinfo=timezone.utc)
    cps = sample_checkpoints(coords, interval_miles=50, duration_seconds=3600, departure=departure)
    assert cps[0]["miles_from_origin"] == 0
    assert cps[-1]["lat"] == 40.9
    assert abs(sum(cp["segment_miles"] for cp in cps) - cps[-1]["miles_from_origin"]) < 0.05
