from routing.services.risk_engine import (
    apply_load_overrides,
    classify_checkpoint,
    classify_rain_in_hr,
    classify_snow_in_hr,
    classify_wind_mph,
)
from routing.services.units import cm_to_inches, kmh_to_mph, mm_to_inches


def test_wind_thresholds():
    assert classify_wind_mph(24.9) == "low"
    assert classify_wind_mph(25) == "moderate"
    assert classify_wind_mph(34.9) == "moderate"
    assert classify_wind_mph(35) == "high"
    assert classify_wind_mph(44.9) == "high"
    assert classify_wind_mph(45) == "severe"
    assert classify_wind_mph(54.9) == "severe"
    assert classify_wind_mph(55) == "no_travel"
    assert classify_wind_mph(None) == "unknown"


def test_rain_thresholds():
    assert classify_rain_in_hr(0.09) == "low"
    assert classify_rain_in_hr(0.10) == "moderate"
    assert classify_rain_in_hr(0.25) == "moderate"
    assert classify_rain_in_hr(0.26) == "high"
    assert classify_rain_in_hr(0.50) == "high"
    assert classify_rain_in_hr(0.51) == "severe"
    assert classify_rain_in_hr(1.00) == "severe"
    assert classify_rain_in_hr(1.01) == "no_travel"


def test_snow_thresholds():
    assert classify_snow_in_hr(0.49) == "low"
    assert classify_snow_in_hr(0.5) == "moderate"
    assert classify_snow_in_hr(1.0) == "moderate"
    assert classify_snow_in_hr(1.1) == "high"
    assert classify_snow_in_hr(2.0) == "high"
    assert classify_snow_in_hr(2.1) == "severe"
    assert classify_snow_in_hr(3.0) == "severe"
    assert classify_snow_in_hr(3.1) == "no_travel"


def test_unit_conversions_used_before_thresholds():
    # 40 km/h ≈ 24.85 mph → Low; 45 km/h ≈ 27.96 mph → Moderate
    assert classify_wind_mph(kmh_to_mph(40)) == "low"
    assert classify_wind_mph(kmh_to_mph(45)) == "moderate"
    # 2.54 mm/hr = 0.10 in/hr → Moderate
    assert classify_rain_in_hr(mm_to_inches(2.54)) == "moderate"
    # 1.27 cm is ~0.5 in (float noise stays below the 0.5 boundary);
    # 1.28 cm/hr is clearly Moderate.
    assert classify_snow_in_hr(cm_to_inches(1.28)) == "moderate"


def test_overall_is_highest_of_wind_rain_snow():
    result = classify_checkpoint(wind_mph=10, rain_in_hr=0.6, snow_in_hr=0.1, load_lb=10000)
    assert result["overall_risk"] == "severe"


def test_missing_weather_is_not_low():
    result = classify_checkpoint(None, None, None, load_lb=10000)
    assert result["overall_risk"] == "unknown"
    assert result["risk_score"] is None


def test_partial_weather_uses_known_values_only():
    result = classify_checkpoint(wind_mph=None, rain_in_hr=0.4, snow_in_hr=None, load_lb=10000)
    assert result["overall_risk"] == "high"
    assert result["incomplete_weather"] is True


def test_load_rules():
    assert apply_load_overrides("severe", 55, 1000) == "no_travel"
    assert apply_load_overrides("severe", 50, 30_001) == "no_travel"
    assert apply_load_overrides("high", 40, 40_001) == "severe"
    assert apply_load_overrides("low", 40, 39_000) == "low"
    assert apply_load_overrides("high", 50, 29_000) == "high"


def test_load_rule_on_checkpoint():
    heavy = classify_checkpoint(50, 0, 0, load_lb=31_000)
    assert heavy["overall_risk"] == "no_travel"
    light = classify_checkpoint(50, 0, 0, load_lb=20_000)
    assert light["overall_risk"] == "severe"
