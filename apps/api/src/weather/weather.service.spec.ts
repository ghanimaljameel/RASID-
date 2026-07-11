import { describe, expect, it, vi } from "vitest";
import { WeatherService } from "./weather.service";
import type { WeatherProvider, WeatherSnapshot } from "./weather.types";

const snap: WeatherSnapshot = {
  tempC: 42,
  condition: "hot",
  source: "test",
  at: new Date().toISOString(),
};

describe("WeatherService", () => {
  it("returns null when coordinates are missing", async () => {
    const provider = { current: vi.fn() } as WeatherProvider;
    const svc = new WeatherService(provider);
    expect(await svc.current(null, null)).toBeNull();
    expect(provider.current).not.toHaveBeenCalled();
  });

  it("caches by rounded location (one provider call for repeats)", async () => {
    const provider = { current: vi.fn().mockResolvedValue(snap) } as WeatherProvider;
    const svc = new WeatherService(provider);
    await svc.current(32.6167, 44.0247);
    await svc.current(32.6167, 44.0247);
    expect(provider.current).toHaveBeenCalledTimes(1);
  });

  it("degrades gracefully to cached value when the provider fails", async () => {
    const provider = {
      current: vi
        .fn()
        .mockResolvedValueOnce(snap)
        .mockRejectedValueOnce(new Error("offline")),
    } as WeatherProvider;
    const svc = new WeatherService(provider);
    await svc.current(10, 10); // primes cache
    // force cache expiry by advancing time
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    const res = await svc.current(10, 10);
    vi.useRealTimers();
    expect(res).toEqual(snap); // returned last cached despite failure
  });
});
