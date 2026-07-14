import { Injectable } from "@nestjs/common";
import type { WeatherProvider, WeatherSnapshot } from "./weather.types";

/**
 * Deterministic stand-in for a real weather API (no external key needed in
 * Phase 1). Produces a plausible seasonal temperature for the given location
 * so daily logs carry weather without an outbound dependency. Swap for a
 * commercial provider by binding WEATHER_PROVIDER to a different class.
 */
@Injectable()
export class StubWeatherProvider implements WeatherProvider {
  async current(lat: number, lng: number): Promise<WeatherSnapshot> {
    const month = new Date().getUTCMonth(); // 0-11
    // Rough Iraq seasonal curve; jitter by location for variety.
    const seasonal = [14, 17, 22, 28, 35, 42, 45, 44, 39, 31, 22, 16][month] ?? 30;
    const jitter = Math.round(((Math.abs(lat) + Math.abs(lng)) % 5) - 2);
    const tempC = seasonal + jitter;
    const condition = tempC >= 40 ? "hot" : tempC <= 15 ? "cool" : "clear";
    return {
      tempC,
      condition,
      humidity: 20,
      source: "stub",
      at: new Date().toISOString(),
    };
  }
}
