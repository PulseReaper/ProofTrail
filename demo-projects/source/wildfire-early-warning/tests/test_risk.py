import pytest

from src.risk import WeatherReading, alert_level, prioritise, risk_score


def test_mild_conditions_stay_low():
    reading = WeatherReading("Harbour", 18, 90, 5)
    assert risk_score(reading) == 30.1
    assert alert_level(risk_score(reading)) == "MODERATE"


def test_hot_dry_windy_conditions_are_extreme():
    reading = WeatherReading("Ridge", 44, 8, 65)
    assert risk_score(reading) == 100.0
    assert alert_level(risk_score(reading)) == "EXTREME"


def test_invalid_humidity_is_rejected():
    for humidity in (-1, 101):
        with pytest.raises(ValueError, match="humidity"):
            risk_score(WeatherReading("Ridge", 30, humidity, 10))


def test_alert_thresholds_are_explicit():
    assert [alert_level(value) for value in (29.9, 30, 55, 80)] == ["LOW", "MODERATE", "HIGH", "EXTREME"]


def test_alerts_are_prioritised_without_mutating_input():
    calm = WeatherReading("Valley", 20, 85, 5)
    severe = WeatherReading("Summit", 40, 15, 40)
    readings = [calm, severe]
    result = prioritise(readings)
    assert result[0][0] == "Summit"
    assert readings == [calm, severe]
