import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, act, fireEvent } from "@testing-library/react";
import DeepSpace from "./DeepSpace.jsx";
import { createDeepSpace } from "../utils/deepSpace";

vi.mock("../utils/deepSpace", async (original) => ({
  ...(await original()),
  createDeepSpace: vi.fn(),
}));

let draw;
let frames;
let motionQuery;

const step = (now) =>
  act(() => {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((callback) => callback(now));
  });
const lastScene = () => draw.mock.lastCall[0];
const scrollTo = (y) => {
  globalThis.scrollY = y;
  fireEvent.scroll(globalThis);
};

beforeEach(() => {
  // The scene is copied, because the component reuses its pointer object.
  draw = vi.fn();
  vi.mocked(createDeepSpace).mockReset();
  vi.mocked(createDeepSpace).mockReturnValue((scene) =>
    draw({ ...scene, pointer: { ...scene.pointer } }),
  );
  frames = new Map();
  let id = 0;
  motionQuery = Object.assign(new EventTarget(), { matches: false });
  vi.spyOn(globalThis, "matchMedia").mockReturnValue(motionQuery);
  vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
    frames.set(++id, cb);
    return id;
  });
  vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((n) =>
    frames.delete(n),
  );
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
    globalThis.innerHeight + 3000,
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.scrollY = 0;
});

describe("DeepSpace", () => {
  it("flies on with the scroll position and names what is in view", () => {
    const { container } = render(<DeepSpace />);
    step(0);
    expect(lastScene().progress).toBe(0);
    expect(container.textContent).toContain("Pulsar");

    scrollTo(3000);
    step(50);
    expect(lastScene().progress).toBeGreaterThan(0);
    expect(lastScene().progress).toBeLessThan(1);
    for (let now = 100; now < 3000; now += 50) step(now);
    expect(lastScene().progress).toBeCloseTo(1);
    expect(container.textContent).toContain("Black hole");
  });

  it("darkens behind text", () => {
    const { container } = render(<DeepSpace />);
    step(0);
    const scrim = container.querySelector(".sky-scrim");
    expect(scrim.style.opacity).toBe("0");
    scrollTo(3000);
    step(16);
    expect(scrim.style.opacity).toBe("1");
    expect(lastScene().brightness).toBeCloseTo(0.78);
  });

  it("tilts towards the pointer", () => {
    render(<DeepSpace />);
    step(0);
    fireEvent(
      globalThis,
      new MouseEvent("pointermove", { clientX: globalThis.innerWidth, clientY: 0 }),
    );
    step(50);
    expect(lastScene().pointer.x).toBeGreaterThan(0);
    expect(lastScene().pointer.y).toBeGreaterThan(0);
  });

  it("runs no loop with reduced motion and jumps from object to object", () => {
    motionQuery.matches = true;
    render(<DeepSpace />);
    expect(frames.size).toBe(0);
    act(() => scrollTo(1200));
    expect(lastScene().progress).toBeCloseTo(1 / 3);
    expect(lastScene().time).toBe(4);

    motionQuery.matches = false;
    act(() => motionQuery.dispatchEvent(new Event("change")));
    expect(frames.size).toBe(1);
    const calls = draw.mock.calls.length;
    scrollTo(0);
    expect(draw).toHaveBeenCalledTimes(calls);
  });

  it("pauses while the tab is hidden and stops on unmount", () => {
    const { unmount } = render(<DeepSpace />);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    expect(frames.size).toBe(0);
    hidden.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    expect(frames.size).toBe(1);
    unmount();
    expect(frames.size).toBe(0);
  });

  it("survives a lost graphics context", () => {
    const { container } = render(<DeepSpace />);
    const canvas = container.querySelector("canvas");
    fireEvent(canvas, new Event("webglcontextlost", { cancelable: true }));
    step(0);
    expect(draw).not.toHaveBeenCalled();
    fireEvent(canvas, new Event("webglcontextrestored"));
    step(16);
    expect(draw).toHaveBeenCalled();
  });

  it("still shows the page without WebGL", () => {
    vi.mocked(createDeepSpace).mockReturnValue(null);
    const { container } = render(<DeepSpace />);
    step(0);
    expect(container.textContent).toContain("Pulsar");
  });
});
