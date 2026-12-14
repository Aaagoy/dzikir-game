import { act, cleanup, render, screen } from "@testing-library/react";
import { Activity, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  apiGet: vi.fn(),
  auth: { uid: "guest-1", isGuest: true, ready: true, getIdToken: async () => "token-1" },
}));

vi.mock("@/lib/api/client", () => ({ apiGet: fake.apiGet }));
vi.mock("@/lib/firebase/auth-provider", () => ({ useAuth: () => fake.auth }));

import { NicknameField } from "./nickname-field";

function Field({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return <NicknameField value={value} onChange={setValue} />;
}

beforeEach(() => {
  vi.useFakeTimers();
  fake.apiGet.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("NicknameField", () => {
  it("ignores an availability answer that arrives while the page is hidden", async () => {
    let answerFirst!: (r: unknown) => void;
    fake.apiGet
      .mockReturnValueOnce(new Promise((r) => (answerFirst = r)))
      .mockReturnValueOnce(new Promise(() => {})); // the check after showing again stays pending
    const tree = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Field initial="Hamba" />
      </Activity>
    );
    const view = render(tree("visible"));
    await act(async () => vi.advanceTimersByTime(400));
    expect(fake.apiGet).toHaveBeenCalledTimes(1);

    view.rerender(tree("hidden"));
    await act(async () => answerFirst({ ok: true, data: { available: false, reason: "TAKEN" } }));
    view.rerender(tree("visible"));

    expect(screen.queryByText("Nickname ini sudah dipakai. Coba yang lain.")).toBeNull();
  });

  it("shows the latest answer", async () => {
    fake.apiGet.mockResolvedValue({ ok: true, data: { available: true } });
    render(<Field initial="Hamba" />);
    await act(async () => vi.advanceTimersByTime(400));
    expect(fake.apiGet).toHaveBeenCalledWith("/api/nicknames/check?n=Hamba", "token-1");
    expect(screen.getByText("Nickname tersedia.")).toBeTruthy();
  });
});
