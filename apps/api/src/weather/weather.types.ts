export interface WeatherSnapshot {
  tempC: number;
  condition: string;
  humidity?: number;
  source: string;
  at: string; // ISO timestamp
}

/**
 * Pluggable weather source (spec §7 auto weather). A commercial provider can
 * replace the stub later without touching daily-log logic.
 */
export interface WeatherProvider {
  current(lat: number, lng: number): Promise<WeatherSnapshot>;
}

export const WEATHER_PROVIDER = Symbol("WEATHER_PROVIDER");
