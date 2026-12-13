import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, cooldownError, logRouteError } from "./errors";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("apiError", () => {
  it("builds the uniform error body with the code's status", async () => {
    const res = apiError("TOO_FAST", "Terlalu cepat.");
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: { code: "TOO_FAST", message: "Terlalu cepat." } });
  });
});

describe("logRouteError", () => {
  it("logs only the route, the error name and its message", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = Object.assign(new TypeError("bad thing"), { token: "secret-token", body: { levelId: 1 } });

    logRouteError("POST /api/runs", err);

    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]).toEqual(["[POST /api/runs] TypeError: bad thing"]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-token");
  });

  it("logs a non-Error value by its type only, not its contents", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    logRouteError("POST /api/runs/{runId}/complete", { uid: "u1", token: "secret-token" });

    expect(log.mock.calls[0]).toEqual(["[POST /api/runs/{runId}/complete] NonError: object"]);
  });
});

describe("cooldownError", () => {
  it("is COOLDOWN 429 with the WIB long date and availableAt as ISO", async () => {
    const availableAt = new Date("2026-12-21T03:00:00Z");
    const res = cooldownError(availableAt);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      error: {
        code: "COOLDOWN",
        message: "Bisa diganti lagi pada Senin, 21 Des 2026.",
        availableAt: "2026-12-21T03:00:00.000Z",
      },
    });
  });
});
