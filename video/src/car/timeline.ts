import { interpolate, Easing } from "remotion";

/** Frame plan @30fps — 30 s total. */
export const T = {
  hook: [0, 95],
  scan: [95, 235], // laser sweep 110→215
  cad: [235, 355],
  explode: [355, 470],
  stamp: [470, 580], // press hits body at ~530
  weld: [580, 650],
  paint: [650, 725],
  reveal: [725, 900],
  total: 900,
} as const;

export const SCAN_SWEEP: [number, number] = [110, 215];
export const PRESS: [number, number, number, number] = [526, 534, 542, 560]; // down, hit, hold-end, up
export const WELD: [number, number] = [592, 645];
export const PAINT: [number, number] = [660, 712];
export const DRIVE: [number, number] = [820, 900];

const c = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ramp = (f: number, a: number, b: number, from = 0, to = 1, ease = Easing.inOut(Easing.cubic)) =>
  interpolate(f, [a, b], [from, to], { ...c, easing: ease });
export const keys = (f: number, frames: number[], values: number[]) =>
  interpolate(f, frames, values, { ...c, easing: Easing.inOut(Easing.sin) });
