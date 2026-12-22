import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import Footer from "./Footer.jsx";

afterEach(() => cleanup());

describe("Footer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders the GitHub source link", () => {
    render(<Footer />);
    const link = screen.getByText("Source on GitHub").closest("a");
    expect(link).toBeTruthy();
    expect(link.href).toBe("https://github.com/kamkry-zz/curriculumV");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener noreferrer");
  });

  it("credits the sky photograph as its licence requires", () => {
    render(<Footer />);
    expect(screen.getByText("ESO/S. Brunier").href).toBe(
      "https://www.eso.org/public/images/eso0932a/",
    );
    expect(screen.getByText("CC BY 4.0").href).toBe(
      "https://creativecommons.org/licenses/by/4.0/",
    );
  });

  it("renders the docker run command with the image tag", () => {
    render(<Footer />);
    const cmd = screen.getByText(
      /^docker run -p 8080:8080 ghcr\.io\/kamkry-zz\/curriculumv:\d+\.\d+\.\d+$/,
    );
    expect(cmd).toBeTruthy();
  });

  it('shows "Copy" button by default', () => {
    render(<Footer />);
    expect(screen.getByText("Copy")).toBeTruthy();
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it('copies to clipboard and shows "Copied" on click', async () => {
    render(<Footer />);
    const button = screen.getByText("Copy").closest("button");
    fireEvent.click(button);
    await act(async () => {});
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringMatching(
        /^docker run -p 8080:8080 ghcr\.io\/kamkry-zz\/curriculumv:\d+\.\d+\.\d+$/,
      ),
    );
    expect(screen.getByText("Copied")).toBeTruthy();
    expect(screen.queryByText("Copy")).toBeNull();
  });

  it('reverts to "Copy" after the timeout', async () => {
    render(<Footer />);
    const button = screen.getByText("Copy").closest("button");
    fireEvent.click(button);
    await act(async () => {});
    expect(screen.getByText("Copied")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText("Copy")).toBeTruthy();
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("stays on Copy when clipboard API fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    navigator.clipboard.writeText = vi.fn().mockRejectedValue(new Error("denied"));

    render(<Footer />);
    const button = screen.getByText("Copy").closest("button");
    fireEvent.click(button);
    await act(async () => {});

    expect(screen.getByText("Copy")).toBeTruthy();
    expect(screen.queryByText("Copied")).toBeNull();

    consoleSpy.mockRestore();
  });
});
