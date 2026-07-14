import { Global, Module } from "@nestjs/common";
import { RuleInsightProvider } from "./rule-insight.provider";
import { INSIGHT_PROVIDER } from "./insight.types";

@Global()
@Module({
  providers: [
    RuleInsightProvider,
    { provide: INSIGHT_PROVIDER, useExisting: RuleInsightProvider },
  ],
  exports: [INSIGHT_PROVIDER],
})
export class InsightsModule {}
