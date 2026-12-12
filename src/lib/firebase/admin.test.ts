import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { assertNoEmulatorInProduction } from "./admin";

describe("assertNoEmulatorInProduction", () => {
  it("throws in Vercel production when an emulator host is set", () => {
    expect(() =>
      assertNoEmulatorInProduction({ VERCEL_ENV: "production", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8085" }),
    ).toThrow(/must not be set in production/);
    expect(() =>
      assertNoEmulatorInProduction({ VERCEL_ENV: "production", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" }),
    ).toThrow(/must not be set in production/);
  });

  it("allows production without emulator hosts, and emulators outside production", () => {
    expect(() => assertNoEmulatorInProduction({ VERCEL_ENV: "production" })).not.toThrow();
    expect(() => assertNoEmulatorInProduction({ VERCEL_ENV: "preview", FIRESTORE_EMULATOR_HOST: "x" })).not.toThrow();
    expect(() => assertNoEmulatorInProduction({ FIRESTORE_EMULATOR_HOST: "x", FIREBASE_AUTH_EMULATOR_HOST: "y" })).not.toThrow();
  });
});
