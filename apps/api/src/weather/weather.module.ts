import { Module } from "@nestjs/common";
import { WeatherService } from "./weather.service";
import { StubWeatherProvider } from "./stub.provider";
import { WEATHER_PROVIDER } from "./weather.types";

@Module({
  providers: [
    WeatherService,
    StubWeatherProvider,
    { provide: WEATHER_PROVIDER, useExisting: StubWeatherProvider },
  ],
  exports: [WeatherService],
})
export class WeatherModule {}
