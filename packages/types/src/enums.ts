/**
 * Shared enum unions mirroring the Prisma schema (RASID_BUILD_SPEC.md §4–§5).
 * Kept as `as const` tuples so both values and types are usable across
 * web/mobile without importing the Prisma client.
 */

export const ROLES = [
  "SUPER_ADMIN",
  "ORG_ADMIN",
  "OWNER_VIEWER",
  "PROJECT_MANAGER",
  "SITE_ENGINEER",
  "HSE_OFFICER",
  "FOREMAN",
] as const;
export type Role = (typeof ROLES)[number];

export const PERMIT_TYPES = [
  "HOT_WORK",
  "LIFTING",
  "CONFINED_SPACE",
  "EXCAVATION",
  "WORK_AT_HEIGHT",
] as const;
export type PermitType = (typeof PERMIT_TYPES)[number];

export const PERMIT_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "ACTIVE",
  "HELD",
  "CLOSED",
  "REJECTED",
] as const;
export type PermitStatus = (typeof PERMIT_STATUSES)[number];

export const DAILY_LOG_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "RETURNED",
] as const;
export type DailyLogStatus = (typeof DAILY_LOG_STATUSES)[number];

export const TASK_STATUSES = ["OPEN", "DONE", "VERIFIED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const OBSERVATION_TYPES = [
  "UNSAFE_CONDITION",
  "UNSAFE_ACT",
  "NEAR_MISS",
] as const;
export type ObservationType = (typeof OBSERVATION_TYPES)[number];

export const SEVERITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SOS_STATUSES = ["ACTIVE", "RESPONDING", "RESOLVED"] as const;
export type SosStatus = (typeof SOS_STATUSES)[number];
