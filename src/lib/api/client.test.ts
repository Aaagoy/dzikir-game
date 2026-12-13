import { afterEach, describe, expect, it, vi } from "vitest";
import { apiGet, apiPost } from "./client";

afterEach(() => vi.unstubAllGlobals());

describe("apiGet", () => {
  it("sends the token and returns the JSON body", async () => {
    const fetchMock = vi.fn(async () => Response.json({ rank: 3 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiGet("/api/leaderboard/me", "tok")).resolves.toEqual({ ok: true, data: { rank: 3 } });
    expect(fetchMock).toHaveBeenCalledWith("/api/leaderboard/me", {
      method: "GET",
      headers: { Authorization: "Bearer tok" },
    });
  });

  it("returns the API error body", async () => {
    const error = { code: "NOT_REGISTERED", message: "Fitur ini hanya untuk pemain terdaftar." };
    vi.stubGlobal("fetch", async () => Response.json({ error }, { status: 403 }));
    await expect(apiGet("/api/leaderboard/me", "tok")).resolves.toEqual({ ok: false, error });
  });

  it("never throws when the network fails", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(apiGet("/x", "tok")).resolves.toEqual({
      ok: false,
      error: { code: "NETWORK", message: "Tidak ada koneksi. Coba lagi." },
    });
  });
});

describe("apiPost", () => {
  it("posts JSON with the token", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ticketId: "t" }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiPost("/api/account/merge-ticket", {}, "tok")).resolves.toEqual({ ok: true, data: { ticketId: "t" } });
    expect(fetchMock).toHaveBeenCalledWith("/api/account/merge-ticket", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
      body: "{}",
    });
  });

  it("does not throw for a body that cannot be serialised", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    await expect(apiPost("/x", cyclic, "tok")).resolves.toMatchObject({ ok: false, error: { code: "INTERNAL" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
