import { describe, it, expect } from "vitest";
import { resolveRange } from "./date-presets";

// Fixed "now" in LOCAL time: Mon Jun 15 2026, 12:00. Assertions read local
// date components back off the resolved ISO strings, so they are TZ-independent.
const now = new Date(2026, 5, 15, 12, 0, 0);
const custom = { start: "2026-06-01", end: "2026-06-10" };

function local(iso: string): Date {
  return new Date(iso);
}

describe("resolveRange", () => {
  it("today: local midnight → end of today", () => {
    const r = resolveRange("today", custom, now);
    const s = local(r.start);
    const e = local(r.end);
    expect([s.getMonth(), s.getDate(), s.getHours(), s.getMinutes()]).toEqual([5, 15, 0, 0]);
    expect([e.getMonth(), e.getDate(), e.getHours(), e.getMinutes()]).toEqual([5, 15, 23, 59]);
  });

  it("yesterday: the prior local day, full span", () => {
    const r = resolveRange("yesterday", custom, now);
    const s = local(r.start);
    const e = local(r.end);
    expect([s.getDate(), s.getHours()]).toEqual([14, 0]);
    expect([e.getDate(), e.getHours()]).toEqual([14, 23]);
  });

  it("last7: start of 6 days ago → end of today (7 calendar days incl today)", () => {
    const r = resolveRange("last7", custom, now);
    const s = local(r.start);
    const e = local(r.end);
    expect([s.getMonth(), s.getDate(), s.getHours()]).toEqual([5, 9, 0]);
    expect([e.getMonth(), e.getDate(), e.getHours()]).toEqual([5, 15, 23]);
  });

  it("last14: start of 13 days ago → end of today", () => {
    const r = resolveRange("last14", custom, now);
    const s = local(r.start);
    const e = local(r.end);
    expect([s.getMonth(), s.getDate(), s.getHours()]).toEqual([5, 2, 0]); // Jun 2
    expect([e.getMonth(), e.getDate()]).toEqual([5, 15]);
  });

  it("last30: start of 29 days ago → end of today", () => {
    const r = resolveRange("last30", custom, now);
    const s = local(r.start);
    const e = local(r.end);
    expect([s.getMonth(), s.getDate(), s.getHours()]).toEqual([4, 17, 0]); // May 17
    expect([e.getMonth(), e.getDate()]).toEqual([5, 15]);
  });

  it("custom: uses the provided dates at local day boundaries", () => {
    const r = resolveRange("custom", custom, now);
    const s = local(r.start);
    const e = local(r.end);
    expect([s.getMonth(), s.getDate(), s.getHours(), s.getMinutes()]).toEqual([5, 1, 0, 0]);
    expect([e.getMonth(), e.getDate(), e.getHours(), e.getMinutes()]).toEqual([5, 10, 23, 59]);
  });
});
