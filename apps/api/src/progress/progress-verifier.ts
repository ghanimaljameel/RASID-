import { Injectable } from "@nestjs/common";
import { ProgressMethod } from "@prisma/client";

export interface VerifiedProgress {
  pct: number;
  confidence: number;
  method: ProgressMethod;
}

/**
 * Pluggable progress verification (spec §12): `verify(zoneId, photos[]) →
 * {pct, confidence}`. Phase 1 returns MANUAL entries only; the computer-vision
 * model plugs in behind this interface later without touching earned-value.
 */
export interface ProgressVerifier {
  verify(
    zoneId: string,
    photoFileIds: string[],
    manualPct: number,
  ): Promise<VerifiedProgress>;
}

export const PROGRESS_VERIFIER = Symbol("PROGRESS_VERIFIER");

/** Phase 1: trust the site engineer's manual figure (evidence photos attached). */
@Injectable()
export class ManualProgressVerifier implements ProgressVerifier {
  async verify(
    _zoneId: string,
    _photoFileIds: string[],
    manualPct: number,
  ): Promise<VerifiedProgress> {
    return { pct: manualPct, confidence: 1, method: ProgressMethod.MANUAL };
  }
}
