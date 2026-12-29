"""Unit conversions used before applying assignment risk thresholds."""

KMH_TO_MPH = 0.621371
MM_TO_IN = 1 / 25.4
CM_TO_IN = 1 / 2.54
METERS_TO_MILES = 0.000621371
MILES_TO_METERS = 1609.344


def kmh_to_mph(value_kmh: float | None) -> float | None:
    if value_kmh is None:
        return None
    return float(value_kmh) * KMH_TO_MPH


def mm_to_inches(value_mm: float | None) -> float | None:
    if value_mm is None:
        return None
    return float(value_mm) * MM_TO_IN


def cm_to_inches(value_cm: float | None) -> float | None:
    if value_cm is None:
        return None
    return float(value_cm) * CM_TO_IN


def meters_to_miles(value_m: float) -> float:
    return float(value_m) * METERS_TO_MILES


def miles_to_meters(value_mi: float) -> float:
    return float(value_mi) * MILES_TO_METERS
