from dataclasses import dataclass


@dataclass(frozen=True)
class WeatherReading:
    station: str
    temperature_c: float
    humidity_pct: float
    wind_kph: float

    def validate(self) -> None:
        if not self.station.strip():
            raise ValueError("station is required")
        if not 0 <= self.humidity_pct <= 100:
            raise ValueError("humidity must be between 0 and 100")
        if self.wind_kph < 0:
            raise ValueError("wind cannot be negative")


def risk_score(reading: WeatherReading) -> float:
    reading.validate()
    score = reading.temperature_c * 1.2 + (100 - reading.humidity_pct) * 0.45 + reading.wind_kph * 0.8
    return round(max(0.0, min(100.0, score)), 1)


def alert_level(score: float) -> str:
    if score < 30:
        return "LOW"
    if score < 55:
        return "MODERATE"
    if score < 80:
        return "HIGH"
    return "EXTREME"


def prioritise(readings: list[WeatherReading]) -> list[tuple[str, float, str]]:
    scored = [(item.station, risk_score(item)) for item in readings]
    return [(station, score, alert_level(score)) for station, score in sorted(scored, key=lambda item: item[1], reverse=True)]
