import { act, fireEvent, render, screen } from "@testing-library/react";
import { Activity, StrictMode } from "react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ModelDownloadDialog } from "./model-download-dialog";

// jsdom has <dialog> but not showModal()/close(): minimal stand-ins that only toggle `open` (close fires no event,
// so the tests dispatch "close" themselves, as a browser would).
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  if (typeof proto.showModal !== "function") {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
});

function setup(open = true) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const view = render(<ModelDownloadDialog open={open} sizeMb={69} onConfirm={onConfirm} onCancel={onCancel} />);
  const dialog = view.container.querySelector("dialog")!;
  return { onConfirm, onCancel, dialog, view };
}

describe("ModelDownloadDialog", () => {
  it("opens as a modal with focus on the download button, showing the size", () => {
    const { dialog } = setup();
    expect(dialog.open).toBe(true);
    const confirm = screen.getByRole("button", { name: "Unduh 69 MB" });
    expect(document.activeElement).toBe(confirm);
  });

  it("Escape (cancel event) calls onCancel once and keeps the dialog open for the caller to close", () => {
    const { dialog, onCancel } = setup();
    const event = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
  });

  it("a close the browser forces while open reports onCancel once, even after a cancel", () => {
    const { dialog, onCancel } = setup();
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    dialog.close();
    fireEvent(dialog, new Event("close"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("a forced close alone reports onCancel", () => {
    const { dialog, onCancel } = setup();
    dialog.close();
    fireEvent(dialog, new Event("close"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("closing because the caller set open=false does not call onCancel", () => {
    const { dialog, onCancel, onConfirm, view } = setup();
    view.rerender(<ModelDownloadDialog open={false} sizeMb={69} onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent(dialog, new Event("close"));
    expect(dialog.open).toBe(false);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("the buttons call onConfirm and onCancel", async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = setup();
    await user.click(screen.getByRole("button", { name: "Unduh 69 MB" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Batal" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("closes the modal when Next hides the page in <Activity>", () => {
    const props = { sizeMb: 69, onConfirm: vi.fn(), onCancel: vi.fn() };
    const view = render(
      <Activity mode="visible">
        <ModelDownloadDialog open {...props} />
      </Activity>,
    );
    const dialog = view.container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    view.rerender(
      <Activity mode="hidden">
        <ModelDownloadDialog open {...props} />
      </Activity>,
    );
    expect(dialog.open).toBe(false);
  });

  it("stays open and reports no cancel under Strict Mode, whose extra effect cleanup closes it once", async () => {
    // Like a browser: close() fires a "close" event later, and that event is not cancelled by a showModal() meanwhile.
    const proto = HTMLDialogElement.prototype;
    const originalClose = proto.close;
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      setTimeout(() => this.dispatchEvent(new Event("close")), 0);
    };
    try {
      const onCancel = vi.fn();
      const view = render(
        <StrictMode>
          <ModelDownloadDialog open sizeMb={69} onConfirm={() => {}} onCancel={onCancel} />
        </StrictMode>,
      );
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(view.container.querySelector("dialog")!.open).toBe(true);
      expect(onCancel).not.toHaveBeenCalled();
    } finally {
      proto.close = originalClose;
    }
  });
});
