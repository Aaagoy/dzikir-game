import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PLAYED_STORAGE_KEY } from "@/lib/play-history";
import { HomePlayLink } from "./home-play-link";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const href = () => screen.getByRole("link", { name: "Main sekarang" }).getAttribute("href");

describe("HomePlayLink", () => {
  it("leads a first visit straight to Lv 1", () => {
    render(<HomePlayLink />);
    expect(href()).toBe("/main/1");
  });

  it("leads to the map once this browser has seen a finished level", () => {
    localStorage.setItem(PLAYED_STORAGE_KEY, "1");
    render(<HomePlayLink />);
    expect(href()).toBe("/main");
  });
});
