import { describe, expect, it, vi } from "vitest";

// AuthProvider wraps every page and imports this module: it must not pull the Firestore SDK in with it.
vi.mock("firebase/firestore", () => {
  throw new Error("client.ts must not import firebase/firestore");
});

describe("firebase client module", () => {
  it("loads without the Firestore SDK", async () => {
    const mod = await import("./client");
    expect(typeof mod.getFirebase).toBe("function");
  });
});
