import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";

vi.mock("../utils/genie", () => ({
  drawGenie: vi.fn(),
  planGenie: vi.fn(() => ({})),
  snapshotPhoto: vi.fn(() => ({})),
}));

import { drawGenie } from "../utils/genie";
import PhotoGallery from "./PhotoGallery.jsx";

const photos = [1, 2, 3].map((n) => ({
  src: `/photo-${n}.webp`,
  alt: `Photo ${n}`,
  caption: `Caption ${n}`,
}));

let frames;
let clock;

function runFrames(count) {
  act(() => {
    for (let i = 0; i < count; i++) {
      clock += 34;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((callback) => callback(clock));
    }
  });
}

function reduceMotion(matches) {
  vi.spyOn(globalThis, "matchMedia").mockReturnValue({ matches });
}

beforeEach(() => {
  frames = new Map();
  clock = 0;
  let id = 0;
  vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
    frames.set(++id, cb);
    return id;
  });
  vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((n) =>
    frames.delete(n),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    setTransform: vi.fn(),
    clearRect: vi.fn(),
  });
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(1200);
  vi.mocked(drawGenie).mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const trigger = () => screen.getByRole("button", { name: /^Open/ });
const dialog = () => document.querySelector("dialog");
const shade = () => screen.getByRole("button", { name: "Close gallery" });
const panel = () => document.querySelector("[data-gallery-panel]");

async function open(list = photos) {
  render(<PhotoGallery photos={list} label="Acme" />);
  fireEvent.click(trigger());
  await act(async () => {});
}

async function openFully(list) {
  await open(list);
  runFrames(30);
}

describe("PhotoGallery", () => {
  it("stays out of exports and describes itself", () => {
    const { container } = render(<PhotoGallery photos={photos} label="Acme" />);
    expect(container.querySelector("[data-html2canvas-ignore]")).toBeTruthy();
    expect(trigger().getAttribute("aria-label")).toBe("Open 3 photos from Acme");
    expect(dialog()).toBeNull();
  });

  it("plays the genie, then shows the real photo", async () => {
    await open();
    expect(panel().dataset.settled).toBe("false");
    runFrames(30);
    expect(panel().dataset.settled).toBe("true");
    const progress = vi.mocked(drawGenie).mock.calls.map((call) => call[3]);
    expect(progress[0]).toBe(1);
    expect(progress.at(-1)).toBe(0);
    expect(screen.getByAltText("Photo 1")).toBeTruthy();
  });

  it("closes with the animation when clicking outside", async () => {
    await openFully();
    fireEvent.click(shade());
    expect(dialog()).toBeTruthy();
    runFrames(30);
    expect(dialog()).toBeNull();
  });

  it("stays open when clicking the photo", async () => {
    await openFully();
    fireEvent.click(screen.getByAltText("Photo 1"));
    runFrames(30);
    expect(dialog()).toBeTruthy();
  });

  it("closes from the button and from Esc", async () => {
    await openFully();
    fireEvent.click(screen.getByRole("button", { name: "Close photos" }));
    runFrames(30);
    expect(dialog()).toBeNull();

    fireEvent.click(trigger());
    await act(async () => {});
    runFrames(30);
    fireEvent(dialog(), new Event("cancel", { cancelable: true }));
    runFrames(30);
    expect(dialog()).toBeNull();
  });

  it("turns back mid-flight when closed while opening", async () => {
    await open();
    runFrames(8);
    const before = vi.mocked(drawGenie).mock.calls.at(-1)[3];
    expect(before).toBeGreaterThan(0);
    fireEvent.click(shade());
    fireEvent.click(shade());
    expect(vi.mocked(drawGenie).mock.calls.at(-1)[3]).toBe(before);
    runFrames(30);
    expect(dialog()).toBeNull();
  });

  it("closes at once when the photo never started moving", async () => {
    render(<PhotoGallery photos={photos} label="Acme" />);
    fireEvent.click(trigger());
    fireEvent.click(shade());
    await act(async () => {});
    expect(dialog()).toBeNull();
    expect(drawGenie).not.toHaveBeenCalled();
  });

  it("moves between photos with buttons, arrows and swipes", async () => {
    await openFully();
    const at = (n) => expect(screen.getByAltText(`Photo ${n}`)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next photo" }));
    at(2);
    fireEvent.click(screen.getByRole("button", { name: "Previous photo" }));
    at(1);
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    at(3);
    fireEvent.keyDown(document, { key: "ArrowRight" });
    at(1);

    const swipe = (from, to) => {
      fireEvent(panel(), new MouseEvent("pointerdown", { clientX: from, bubbles: true }));
      fireEvent(panel(), new MouseEvent("pointerup", { clientX: to, bubbles: true }));
    };
    swipe(200, 100);
    at(2);
    swipe(100, 200);
    at(1);
    swipe(100, 110);
    at(1);

    fireEvent(panel(), new MouseEvent("pointerdown", { clientX: 200, bubbles: true }));
    fireEvent(panel(), new MouseEvent("pointercancel", { bubbles: true }));
    fireEvent(panel(), new MouseEvent("pointerup", { clientX: 0, bubbles: true }));
    at(1);
  });

  it("has no navigation for a single photo", async () => {
    await openFully(photos.slice(0, 1));
    expect(trigger().getAttribute("aria-label")).toBe("Open 1 photo from Acme");
    expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByAltText("Photo 1")).toBeTruthy();
  });

  it("skips the animation with reduced motion", async () => {
    reduceMotion(true);
    await open();
    expect(panel().dataset.settled).toBe("true");
    fireEvent.click(shade());
    expect(dialog()).toBeNull();
    expect(drawGenie).not.toHaveBeenCalled();
  });

  it("still opens and closes when the photo cannot be decoded", async () => {
    vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(new Error("broken"));
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    await open();
    expect(panel().dataset.settled).toBe("true");
    fireEvent.click(shade());
    expect(dialog()).toBeNull();
  });
});
