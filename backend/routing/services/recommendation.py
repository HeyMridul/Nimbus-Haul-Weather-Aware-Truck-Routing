"""Lexicographic route ranking per assignment priority."""

from __future__ import annotations

from typing import Any


def _sort_key(route: dict[str, Any]) -> tuple:
    return (
        1 if route.get("has_no_travel") else 0,
        route.get("severe_miles", 0.0),
        route.get("high_miles", 0.0),
        route.get("average_risk", float("inf")),
        route.get("duration_seconds", float("inf")),
    )


def rank_routes(routes: list[dict[str, Any]]) -> dict[str, Any]:
    if not routes:
        return {
            "routes": [],
            "recommended_route_id": None,
            "all_routes_unsafe": False,
            "recommendation_note": "No routes were returned by the routing service.",
        }

    ranked = sorted(routes, key=_sort_key)
    travel_ok = [r for r in ranked if not r.get("has_no_travel")]
    all_unsafe = len(travel_ok) == 0

    if all_unsafe:
        recommended = ranked[0]
        note = (
            "All available routes include No Travel weather or load conditions. "
            "No safe route can be recommended."
        )
        recommended_id = None
    else:
        recommended = travel_ok[0]
        recommended_id = recommended["id"]
        note = (
            f"{recommended['name']} is recommended: fewest Severe miles, then fewest "
            "High-risk miles, then lowest average risk, then shortest travel time."
        )

    for route in ranked:
        route["is_recommended"] = (
            recommended_id is not None and route["id"] == recommended_id
        )
        route["safety_status"] = "unsafe" if route.get("has_no_travel") else "travel_permitted"

    id_order = {route["id"]: index for index, route in enumerate(ranked)}
    ordered = sorted(routes, key=lambda r: id_order[r["id"]])

    return {
        "routes": ordered,
        "recommended_route_id": recommended_id,
        "all_routes_unsafe": all_unsafe,
        "recommendation_note": note,
    }


def summarize_route_risk(checkpoints: list[dict[str, Any]], duration_seconds: float) -> dict[str, Any]:
    severe_miles = 0.0
    high_miles = 0.0
    weighted_score = 0.0
    scored_miles = 0.0
    unknown_miles = 0.0
    has_no_travel = False

    for cp in checkpoints:
        miles = float(cp.get("segment_miles") or 0.0)
        risk = cp.get("overall_risk")
        if risk == "no_travel":
            has_no_travel = True
        if risk == "severe":
            severe_miles += miles
        if risk == "high":
            high_miles += miles
        score = cp.get("risk_score")
        if score is None or risk == "unknown":
            unknown_miles += miles
        else:
            weighted_score += score * miles
            scored_miles += miles

    average_risk = (weighted_score / scored_miles) if scored_miles > 0 else None

    return {
        "severe_miles": round(severe_miles, 2),
        "high_miles": round(high_miles, 2),
        "unknown_miles": round(unknown_miles, 2),
        "average_risk": round(average_risk, 3) if average_risk is not None else None,
        "has_no_travel": has_no_travel,
        "duration_seconds": duration_seconds,
    }
