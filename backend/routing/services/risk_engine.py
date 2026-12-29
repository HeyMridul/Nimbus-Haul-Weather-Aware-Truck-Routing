"""Weather and load-dependent risk classification.

Thresholds match the assignment exactly. Missing observations are never
treated as Low risk.
"""

from __future__ import annotations

from typing import Any

RISK_ORDER = {
    "low": 1,
    "moderate": 2,
    "high": 3,
    "severe": 4,
    "no_travel": 5,
    "unknown": None,
}

RISK_LABELS = {
    "low": "Low",
    "moderate": "Moderate",
    "high": "High",
    "severe": "Severe",
    "no_travel": "No Travel",
    "unknown": "Unknown",
}


def classify_wind_mph(wind_mph: float | None) -> str:
    if wind_mph is None:
        return "unknown"
    if wind_mph < 25:
        return "low"
    if wind_mph < 35:
        return "moderate"
    if wind_mph < 45:
        return "high"
    if wind_mph < 55:
        return "severe"
    return "no_travel"


def classify_rain_in_hr(rain_in_hr: float | None) -> str:
    if rain_in_hr is None:
        return "unknown"
    if rain_in_hr < 0.10:
        return "low"
    if rain_in_hr <= 0.25:
        return "moderate"
    if rain_in_hr <= 0.50:
        return "high"
    if rain_in_hr <= 1.00:
        return "severe"
    return "no_travel"


def classify_snow_in_hr(snow_in_hr: float | None) -> str:
    if snow_in_hr is None:
        return "unknown"
    if snow_in_hr < 0.5:
        return "low"
    if snow_in_hr <= 1.0:
        return "moderate"
    if snow_in_hr <= 2.0:
        return "high"
    if snow_in_hr <= 3.0:
        return "severe"
    return "no_travel"


def _higher_risk(a: str, b: str) -> str:
    if a == "unknown":
        return b
    if b == "unknown":
        return a
    return a if RISK_ORDER[a] >= RISK_ORDER[b] else b


def apply_load_overrides(
    overall: str,
    wind_mph: float | None,
    load_lb: float,
) -> str:
    """Apply load-dependent wind rules after weather classification."""
    if wind_mph is None:
        return overall

    if wind_mph >= 55:
        return "no_travel"
    if 45 <= wind_mph < 55 and load_lb > 30_000:
        return "no_travel"
    if 35 <= wind_mph < 45 and load_lb > 40_000:
        return _higher_risk(overall, "severe")
    return overall


def classify_checkpoint(
    wind_mph: float | None,
    rain_in_hr: float | None,
    snow_in_hr: float | None,
    load_lb: float,
) -> dict[str, Any]:
    wind_risk = classify_wind_mph(wind_mph)
    rain_risk = classify_rain_in_hr(rain_in_hr)
    snow_risk = classify_snow_in_hr(snow_in_hr)

    known = [r for r in (wind_risk, rain_risk, snow_risk) if r != "unknown"]
    if not known:
        overall = "unknown"
    else:
        overall = known[0]
        for risk in known[1:]:
            overall = _higher_risk(overall, risk)

    overall = apply_load_overrides(overall, wind_mph, load_lb)
    score = RISK_ORDER[overall]

    return {
        "wind_risk": wind_risk,
        "rain_risk": rain_risk,
        "snow_risk": snow_risk,
        "overall_risk": overall,
        "overall_label": RISK_LABELS[overall],
        "risk_score": score,
        "incomplete_weather": overall == "unknown" or len(known) < 3,
    }


def numeric_score(risk: str) -> float | None:
    return RISK_ORDER.get(risk)
