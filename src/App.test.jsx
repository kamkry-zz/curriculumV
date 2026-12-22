import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";

const cvState = vi.hoisted(() => ({ attachRef: true }));

vi.mock("./components/CV", () => ({
  default: ({ ref }) => <div ref={cvState.attachRef ? ref : null}>CV Mock</div>,
}));
vi.mock("./components/Background", () => ({ default: () => null }));
vi.mock("./utils/export", () => ({
  exportPDF: vi.fn(),
  exportPNG: vi.fn(),
  exportJPEG: vi.fn(),
}));
vi.mock("js-yaml", () => ({
  load: () => ({ name: "Test", title: "Engineer", email: "test@test.com" }),
}));
vi.mock("./data/resume.yaml?raw", () => ({ default: "" }));
vi.mock("./data/me.webp", () => ({ default: "" }));

import App from "./App.jsx";
import { exportPDF, exportPNG, exportJPEG } from "./utils/export";

beforeEach(() => {
  cvState.attachRef = true;
  vi.clearAllMocks();
});

afterEach(() => cleanup());

describe("App", () => {
  it("renders the toolbar title", () => {
    render(<App />);
    expect(screen.getByText("Curriculum Vitae")).toBeTruthy();
  });

  it("renders export buttons", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export PNG" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export JPEG" })).toBeTruthy();
  });

  it("shows error when CV element ref is not available", async () => {
    cvState.attachRef = false;
    render(<App />);
    const pdfButton = screen.getByRole("button", { name: "Export PDF" });
    fireEvent.click(pdfButton);
    await act(async () => {});
    expect(
      screen.getByText("CV element not found — report this bug"),
    ).toBeTruthy();
  });

  it.each([
    ["Export PDF", exportPDF],
    ["Export PNG", exportPNG],
    ["Export JPEG", exportJPEG],
  ])("clicking %s calls the matching export function", async (label, fn) => {
    fn.mockResolvedValue(undefined);
    render(<App />);
    const button = screen.getByRole("button", { name: label });

    fireEvent.click(button);
    await act(async () => {});

    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].textContent).toBe("CV Mock");
  });

  it("shows the loading overlay while exporting and hides it after", async () => {
    let resolveExport;
    exportPDF.mockImplementation(
      () => new Promise((resolve) => (resolveExport = resolve)),
    );
    render(<App />);
    const button = screen.getByRole("button", { name: "Export PDF" });

    fireEvent.click(button);
    await act(async () => {});

    expect(screen.getByText("Generating PDF…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export PNG" }).disabled).toBe(
      true,
    );

    await act(async () => {
      resolveExport();
    });

    expect(screen.queryByText("Generating PDF…")).toBeNull();
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeTruthy();
  });

  it("shows an error message when export fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    exportPDF.mockRejectedValue(new Error("canvas blew up"));
    render(<App />);
    const button = screen.getByRole("button", { name: "Export PDF" });

    fireEvent.click(button);
    await act(async () => {});

    expect(screen.getByText("canvas blew up")).toBeTruthy();
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("falls back to a generic error message when the error has no message", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    exportPDF.mockRejectedValue(new Error(""));
    render(<App />);
    const button = screen.getByRole("button", { name: "Export PDF" });

    fireEvent.click(button);
    await act(async () => {});

    expect(screen.getByText("Export failed")).toBeTruthy();
    consoleSpy.mockRestore();
  });

  it("clears a previous error on the next export attempt", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    exportPDF.mockRejectedValue(new Error("first failure"));
    exportPNG.mockResolvedValue(undefined);
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Export PDF" }));
    await act(async () => {});
    expect(screen.getByText("first failure")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Export PNG" }));
    await act(async () => {});
    expect(screen.queryByText("first failure")).toBeNull();
    consoleSpy.mockRestore();
  });

  it("gives the toolbar a backing once the page is scrolled", () => {
    const { container } = render(<App />);
    const toolbar = container.querySelector(".toolbar");
    expect(toolbar.dataset.scrolled).toBe("false");
    globalThis.scrollY = 200;
    fireEvent.scroll(globalThis);
    expect(toolbar.dataset.scrolled).toBe("true");
    globalThis.scrollY = 0;
  });
});
