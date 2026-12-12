import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Counter } from "./counter";

const liveText = () => screen.getByRole("status").textContent;

describe("Counter", () => {
  it("shows the latest count visually", () => {
    render(<Counter done={12} total={100} finished={false} />);
    expect(screen.getByTestId("counter-visual").textContent).toContain("12");
    expect(screen.getByTestId("counter-visual").textContent).toContain("100");
  });

  it("uses a polite live region that announces every reading when the target is at most 33", () => {
    const { rerender } = render(<Counter done={0} total={33} finished={false} />);
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
    const seen = [liveText()];
    for (const done of [1, 2, 3]) {
      rerender(<Counter done={done} total={33} finished={false} />);
      seen.push(liveText());
    }
    expect(new Set(seen).size).toBe(4);
    expect(liveText()).toContain("3");
  });

  it("announces only every tenth reading and the finish when the target is above 33", () => {
    const { rerender } = render(<Counter done={11} total={100} finished={false} />);
    const at11 = liveText();
    rerender(<Counter done={12} total={100} finished={false} />);
    expect(liveText()).toBe(at11);
    rerender(<Counter done={19} total={100} finished={false} />);
    expect(liveText()).toBe(at11);
    rerender(<Counter done={20} total={100} finished={false} />);
    const at20 = liveText();
    expect(at20).not.toBe(at11);
    expect(at20).toContain("20");
    rerender(<Counter done={100} total={100} finished />);
    expect(liveText()).not.toBe(at20);
    expect(liveText()).toContain("Selesai");
  });
});
