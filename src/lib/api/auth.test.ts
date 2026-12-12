import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/admin", () => ({ getAdmin: () => ({ auth: { verifyIdToken: fake.verifyIdToken } }) }));

import { verifyRequest } from "./auth";

const withToken = (token: string) => new Request("http://localhost/api/runs", { headers: { authorization: `Bearer ${token}` } });

beforeEach(() => {
  fake.verifyIdToken.mockReset();
});

describe("verifyRequest", () => {
  it("returns null without a Bearer header, without calling Firebase", async () => {
    expect(await verifyRequest(new Request("http://localhost/api/runs"))).toBeNull();
    expect(fake.verifyIdToken).not.toHaveBeenCalled();
  });

  it("returns uid and isGuest for a valid token", async () => {
    fake.verifyIdToken.mockResolvedValue({ uid: "u1", firebase: { sign_in_provider: "anonymous" } });
    expect(await verifyRequest(withToken("t"))).toEqual({ uid: "u1", isGuest: true });
    fake.verifyIdToken.mockResolvedValue({ uid: "u2", firebase: { sign_in_provider: "password" } });
    expect(await verifyRequest(withToken("t"))).toEqual({ uid: "u2", isGuest: false });
  });

  it("returns null for an auth/* error (bad, expired or revoked token)", async () => {
    fake.verifyIdToken.mockRejectedValue(Object.assign(new Error("expired"), { code: "auth/id-token-expired" }));
    expect(await verifyRequest(withToken("t"))).toBeNull();
  });

  it("rethrows any other error, so the route answers INTERNAL instead of UNAUTHENTICATED", async () => {
    const outage = Object.assign(new Error("fetch failed"), { code: "app/network-error" });
    fake.verifyIdToken.mockRejectedValue(outage);
    await expect(verifyRequest(withToken("t"))).rejects.toBe(outage);
    const plain = new Error("boom");
    fake.verifyIdToken.mockRejectedValue(plain);
    await expect(verifyRequest(withToken("t"))).rejects.toBe(plain);
  });
});
