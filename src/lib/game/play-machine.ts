import type { Level } from "@/content/types";
import type { Streak } from "./streak";

export type CompleteResult = { streak: Streak; totalReadings: number; nextLevelUnlocked: boolean };

export type PlayPhase = "ready" | "starting" | "playing" | "paused" | "finishing" | "done" | "blocked" | "failed";

export type PlayState = {
  phase: PlayPhase;
  stepIndex: number;
  done: number;
  runId: string | null;
  /** Id of `level.steps[stepIndex]`. */
  stepId: string;
  /** Ids of all steps of the level, so the reducer needs no level argument. */
  stepIds: readonly string[];
  result: CompleteResult | null;
  errorCode: string | null;
};

export type PlayEvent =
  | { type: "start" }
  | { type: "run-started"; runId: string }
  | { type: "run-failed"; code: string }
  | { type: "hit"; stepId: string; count: number }
  | { type: "segment"; stepId: string; segmentIndex: number }
  | { type: "step-done"; stepId: string }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "complete-ok"; result: CompleteResult }
  | { type: "complete-failed"; code: string }
  | { type: "complete-retry" }
  | { type: "retry" };

const BLOCKING_CODES: readonly string[] = ["TRIAL_LIMIT", "LEVEL_LOCKED"];
/** Complete failures a resend cannot fix: the run itself was refused. Every other failure may be resent (R9). */
export const NO_RESEND_CODES: readonly string[] = ["TOO_FAST", "RUN_NOT_FOUND"];

export function initialPlayState(level: Level): PlayState {
  return {
    phase: "ready",
    stepIndex: 0,
    done: 0,
    runId: null,
    stepId: level.steps[0].id,
    stepIds: level.steps.map((step) => step.id),
    result: null,
    errorCode: null,
  };
}

// Step progress is accepted while paused too, so a final event that races with the pause is not lost.
function isActive(state: PlayState): boolean {
  return state.phase === "playing" || state.phase === "paused";
}

/** Pure reducer for the play screen. Events that make no sense in the current phase return the same state. */
export function playReducer(state: PlayState, event: PlayEvent): PlayState {
  switch (event.type) {
    case "retry":
      return resetState(state);
    case "start":
      return state.phase === "ready" ? { ...state, phase: "starting" } : state;
    case "run-started":
      return state.phase === "starting" ? { ...state, phase: "playing", runId: event.runId } : state;
    case "run-failed":
      if (state.phase !== "starting") return state;
      return { ...state, phase: BLOCKING_CODES.includes(event.code) ? "blocked" : "failed", errorCode: event.code };
    case "pause":
      return state.phase === "playing" ? { ...state, phase: "paused" } : state;
    case "resume":
      return state.phase === "paused" ? { ...state, phase: "playing" } : state;
    case "complete-ok":
      return state.phase === "finishing" ? { ...state, phase: "done", result: event.result, errorCode: null } : state;
    case "complete-failed":
      return state.phase === "finishing" ? { ...state, phase: "failed", errorCode: event.code } : state;
    case "complete-retry":
      return state.phase === "failed" &&
        state.runId !== null &&
        state.errorCode !== null &&
        !NO_RESEND_CODES.includes(state.errorCode)
        ? { ...state, phase: "finishing", errorCode: null }
        : state;
    case "hit":
      if (!isActive(state) || event.stepId !== state.stepId) return state;
      return { ...state, done: event.count };
    case "segment":
      if (!isActive(state) || event.stepId !== state.stepId) return state;
      return { ...state, done: event.segmentIndex + 1 };
    case "step-done": {
      if (!isActive(state) || event.stepId !== state.stepId) return state;
      if (state.stepIndex >= state.stepIds.length - 1) return { ...state, phase: "finishing" };
      const stepIndex = state.stepIndex + 1;
      return { ...state, stepIndex, done: 0, stepId: state.stepIds[stepIndex] };
    }
  }
}

function resetState(state: PlayState): PlayState {
  return {
    phase: "ready",
    stepIndex: 0,
    done: 0,
    runId: null,
    stepId: state.stepIds[0],
    stepIds: state.stepIds,
    result: null,
    errorCode: null,
  };
}
