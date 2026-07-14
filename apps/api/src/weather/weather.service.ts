import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  WEATHER_PROVIDER,
  type WeatherProvider,
  type WeatherSnapshot,
} from "./weather.types";

interface CacheEntry {
  value: WeatherSnapshot;
  expires: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 min

/**
 * Wraps a WeatherProvider with a short cache and graceful degradation: if the
 * provider fails, returns the last cached value (or null) rather than throwing,
 * so a daily log can still be created offline (spec §7).
 */
@Injectable()
export class WeatherService {
  private readonly logger = new Logger(WeatherService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    @Inject(WEATHER_PROVIDER) private readonly provider: WeatherProvider,
  ) {}

  async current(lat?: number | null, lng?: number | null): Promise<WeatherSnapshot | null> {
    if (lat == null || lng == null) return null;
    const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = this.cache.get(key);
    if (cached && cached.expires > Date.now()) return cached.value;

    try {
      const value = await this.provider.current(lat, lng);
      this.cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
      return value;
    } catch (err) {
      this.logger.warn(`Weather lookup failed, degrading: ${String(err)}`);
      return cached?.value ?? null;
    }
  }
}
