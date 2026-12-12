import { describe, expect, it } from "vitest";
import { getLevel } from "@/content/levels";
import type { Level } from "@/content/types";
import { EMPTY_STREAK } from "./streak";
import { initialPlayState, playReducer, type PlayState } from "./play-machine";

const lv1 = getLevel(1) as Level;
const lv3 = getLevel(3) as Level;
const lv5 = getLevel(5) as Level;

function playing(level: Level): PlayState {
  let s = initialPlayState(level);
  s = playReducer(s, { type: "start" });
  return playReducer(s, { type: "run-started", runId: "r1" });
}

describe("playReducer", () => {
  it("starts in ready on step 0", () => {
    expect(initialPlayState(lv1)).toEqual({
      phase: "ready",
      stepIndex: 0,
      done: 0,
      runId: null,
      stepId: lv1.steps[0].id,
      stepIds: lv1.steps.map((step) => step.id),
      result: null,
      errorCode: null,
    });
  });

  it("goes ready -> starting -> playing", () => {
    const s = playReducer(initialPlayState(lv1), { type: "start" });
    expect(s.phase).toBe("starting");
    expect(playReducer(s, { type: "run-started", runId: "r1" })).toMatchObject({ phase: "playing", runId: "r1" });
  });

  it("hit updates done", () => {
    const s = playReducer(playing(lv1), { type: "hit", stepId: lv1.steps[0].id, count: 5 });
    expect(s.done).toBe(5);
  });

  it("ignores events of another stepId", () => {
    const s = playing(lv3);
    expect(playReducer(s, { type: "hit", stepId: "other", count: 9 })).toBe(s);
    expect(playReducer(s, { type: "segment", stepId: "other", segmentIndex: 1 })).toBe(s);
    expect(playReducer(s, { type: "step-done", stepId: "other" })).toBe(s);
  });

  it("segment sets done to segmentIndex + 1", () => {
    const s = playReducer(playing(lv1), { type: "segment", stepId: lv1.steps[0].id, segmentIndex: 2 });
    expect(s.done).toBe(3);
  });

  it("step-done on step 1 of Lv 3 moves to step 2 with done 0", () => {
    let s = playing(lv3);
    s = playReducer(s, { type: "hit", stepId: lv3.steps[0].id, count: 4 });
    s = playReducer(s, { type: "step-done", stepId: lv3.steps[0].id });
    expect(s.stepIndex).toBe(1);
    expect(s.done).toBe(0);
    expect(s.stepId).toBe(lv3.steps[1].id);
    expect(s.phase).toBe("playing");
  });

  it("step-done on last step goes to finishing", () => {
    let s = playing(lv1);
    s = playReducer(s, { type: "step-done", stepId: lv1.steps[0].id });
    expect(s.phase).toBe("finishing");
  });

  it("TRIAL_LIMIT run-failed goes to blocked", () => {
    const s = playReducer(playReducer(initialPlayState(lv1), { type: "start" }), { type: "run-failed", code: "TRIAL_LIMIT" });
    expect(s.phase).toBe("blocked");
    expect(s.errorCode).toBe("TRIAL_LIMIT");
  });

  it("LEVEL_LOCKED goes to blocked, other codes to failed", () => {
    const starting = playReducer(initialPlayState(lv1), { type: "start" });
    expect(playReducer(starting, { type: "run-failed", code: "LEVEL_LOCKED" }).phase).toBe("blocked");
    expect(playReducer(starting, { type: "run-failed", code: "NETWORK" }).phase).toBe("failed");
  });

  it("TOO_FAST complete-failed goes to failed with errorCode and keeps runId", () => {
    let s = playing(lv1);
    s = playReducer(s, { type: "step-done", stepId: lv1.steps[0].id });
    s = playReducer(s, { type: "complete-failed", code: "TOO_FAST" });
    expect(s).toMatchObject({ phase: "failed", errorCode: "TOO_FAST", runId: "r1" });
  });

  it("complete-ok goes to done with result", () => {
    let s = playing(lv1);
    s = playReducer(s, { type: "step-done", stepId: lv1.steps[0].id });
    const result = { streak: { current: 1, best: 1, lastActiveDate: "2026-12-13", since: "2026-12-13" }, totalReadings: 33, nextLevelUnlocked: true };
    s = playReducer(s, { type: "complete-ok", result });
    expect(s).toMatchObject({ phase: "done", result });
  });

  it("retry resets", () => {
    let s = playing(lv1);
    s = playReducer(s, { type: "step-done", stepId: lv1.steps[0].id });
    s = playReducer(s, { type: "complete-failed", code: "NETWORK" });
    expect(playReducer(s, { type: "retry" })).toEqual(initialPlayState(lv1));
  });

  it("pause then resume keeps done", () => {
    let s = playReducer(playing(lv1), { type: "hit", stepId: lv1.steps[0].id, count: 7 });
    s = playReducer(s, { type: "pause" });
    expect(s.phase).toBe("paused");
    s = playReducer(s, { type: "resume" });
    expect(s).toMatchObject({ phase: "playing", done: 7 });
  });

  it("ignores events in phases where they make no sense", () => {
    const s = initialPlayState(lv1);
    expect(playReducer(s, { type: "pause" })).toBe(s);
    expect(playReducer(s, { type: "hit", stepId: s.stepId, count: 1 })).toBe(s);
    expect(playReducer(s, { type: "complete-ok", result: { streak: EMPTY_STREAK, totalReadings: 0, nextLevelUnlocked: false } })).toBe(s);
  });

  const okResult = { streak: EMPTY_STREAK, totalReadings: 33, nextLevelUnlocked: false };

  it("NETWORK failure -> complete-retry -> finishing keeps runId -> complete-ok -> done", () => {
    let s = playReducer(playing(lv1), { type: "step-done", stepId: lv1.steps[0].id });
    s = playReducer(s, { type: "complete-failed", code: "NETWORK" });
    s = playReducer(s, { type: "complete-retry" });
    expect(s).toMatchObject({ phase: "finishing", runId: "r1", errorCode: null });
    s = playReducer(s, { type: "complete-ok", result: okResult });
    expect(s.phase).toBe("done");
  });

  it("complete-retry is ignored after TOO_FAST or RUN_NOT_FOUND, or without a runId", () => {
    const finishing = playReducer(playing(lv1), { type: "step-done", stepId: lv1.steps[0].id });
    for (const code of ["TOO_FAST", "RUN_NOT_FOUND"]) {
      const s = playReducer(finishing, { type: "complete-failed", code });
      expect(playReducer(s, { type: "complete-retry" })).toBe(s);
    }
    const noRun: PlayState = { ...initialPlayState(lv1), phase: "failed", errorCode: "NETWORK" };
    expect(playReducer(noRun, { type: "complete-retry" })).toBe(noRun);
  });

  it("complete-retry resends after any other failure (INTERNAL, UNAUTHENTICATED, ...)", () => {
    const finishing = playReducer(playing(lv1), { type: "step-done", stepId: lv1.steps[0].id });
    for (const code of ["INTERNAL", "UNAUTHENTICATED", "INVALID_REQUEST", "SIGN_IN_FAILED"]) {
      const s = playReducer(playReducer(finishing, { type: "complete-failed", code }), { type: "complete-retry" });
      expect(s).toMatchObject({ phase: "finishing", runId: "r1", errorCode: null });
    }
  });

  it("accepts hit, segment and last step-done while paused", () => {
    let s = playReducer(playing(lv5), { type: "pause" });
    s = playReducer(s, { type: "segment", stepId: lv5.steps[0].id, segmentIndex: 1 });
    expect(s).toMatchObject({ phase: "paused", done: 2 });
    s = playReducer(s, { type: "hit", stepId: lv5.steps[0].id, count: 3 });
    expect(s.done).toBe(3);
    s = playReducer(s, { type: "step-done", stepId: lv5.steps[0].id });
    expect(s.phase).toBe("finishing");
  });

  it("ignores a late hit of the previous step after moving on", () => {
    let s = playing(lv3);
    s = playReducer(s, { type: "step-done", stepId: lv3.steps[0].id });
    expect(playReducer(s, { type: "hit", stepId: lv3.steps[0].id, count: 9 })).toBe(s);
  });

  it("applies segment on a segmented level and ignores a foreign stepId", () => {
    const s = playing(lv5);
    expect(lv5.steps[0].segments?.length).toBeGreaterThan(1);
    expect(playReducer(s, { type: "segment", stepId: lv5.steps[0].id, segmentIndex: 1 }).done).toBe(2);
    expect(playReducer(s, { type: "segment", stepId: lv1.steps[0].id, segmentIndex: 1 })).toBe(s);
  });
});
