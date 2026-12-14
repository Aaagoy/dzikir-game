import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "./button";

afterEach(() => cleanup());

describe("Button", () => {
  it("while loading: keeps focus, is aria-disabled (not disabled), and ignores clicks", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    const view = render(
      <Button variant="primary" onClick={onClick}>
        Simpan
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Simpan" });
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button);

    view.rerender(
      <Button variant="primary" onClick={onClick} loading>
        Simpan
      </Button>,
    );
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect((button as HTMLButtonElement).disabled).toBe(false);

    await user.click(button);
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button);
  });

  it("a loading submit button does not submit its form", () => {
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" variant="primary" loading>
          Kirim
        </Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("an explicitly disabled button is natively disabled", () => {
    render(
      <Button variant="secondary" disabled>
        Nonaktif
      </Button>,
    );
    expect((screen.getByRole("button", { name: "Nonaktif" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
