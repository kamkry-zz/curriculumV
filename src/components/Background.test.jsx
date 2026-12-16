import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, act, fireEvent } from "@testing-library/react";
import Background, {
  createComet,
  createFlare,
  createMeteor,
  createSatellite,
  createStars,
  dimmed,
  drawComet,
  drawFlare,
  drawMeteor,
  drawSatellite,
  drawStars,
} from "./Background.jsx";

const fakeContext = () => {
  const gradient = { addColorStop: vi.fn() };
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
  };
};

let ctx;
let frames;
let motionQuery;

function step(now) {
  const due = [...frames.values()];
  frames.clear();
  due.forEach((callback) => callback(now));
}

beforeEach(() => {
  ctx = fakeContext();
  frames = new Map();
  let id = 0;
  motionQuery = Object.assign(new EventTarget(), { matches: false });
  vi.spyOn(globalThis, "matchMedia").mockReturnValue(motionQuery);
  vi.spyOn(performance, "now").mockReturnValue(0);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx);
  vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
    frames.set(++id, cb);
    return id;
  });
  vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((n) =>
    frames.delete(n),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.scrollY = 0;
});

describe("dimmed", () => {
  it("fades from full in the hero to the floor behind text", () => {
    expect(dimmed(0, 800, 0.2)).toBe(1);
    expect(dimmed(300, 800, 0.2)).toBeCloseTo(0.6);
    expect(dimmed(5000, 800, 0.2)).toBeCloseTo(0.2);
  });
});

describe("sky objects", () => {
  it("scatters stars across the viewport by density", () => {
    const stars = createStars(1300, 800);
    expect(stars).toHaveLength(40);
    expect(stars.every((s) => s.x <= 1300 && s.y <= 800)).toBe(true);
    drawStars(ctx, stars, 1000);
    expect(ctx.arc).toHaveBeenCalledTimes(40);
  });

  it.each([
    ["flare", createFlare, drawFlare],
    ["meteor", createMeteor, drawMeteor],
    ["satellite", createSatellite, drawSatellite],
    ["comet", createComet, drawComet],
  ])("draws a %s only during its life", (_, create, draw) => {
    for (const random of [0.1, 0.9]) {
      vi.spyOn(Math, "random").mockReturnValue(random);
      const item = create(1200, 800, 100);
      ctx.fill.mockClear();
      draw(ctx, item, 99);
      draw(ctx, item, 100 + item.life);
      expect(ctx.fill).not.toHaveBeenCalled();
      draw(ctx, item, 100 + item.life / 2);
      expect(ctx.fill).toHaveBeenCalled();
    }
  });

  it("glints a satellite once along its pass", () => {
    const satellite = { x: 0, y: 0, dx: 100, dy: 0, flare: 0.5, born: 0, life: 1000 };
    drawSatellite(ctx, satellite, 200);
    expect(ctx.createRadialGradient).not.toHaveBeenCalled();
    drawSatellite(ctx, satellite, 500);
    expect(ctx.createRadialGradient).toHaveBeenCalled();
  });
});

describe("Background", () => {
  it("is hidden from assistive technology", () => {
    const { container } = render(<Background />);
    expect(container.firstChild.getAttribute("aria-hidden")).toBe("true");
  });

  it("brings in moving objects over time", () => {
    render(<Background />);
    step(100);
    expect(ctx.createRadialGradient).not.toHaveBeenCalled();
    step(700);
    step(1200);
    expect(ctx.createRadialGradient).toHaveBeenCalled();
    step(9500);
    step(10000);
    expect(ctx.createLinearGradient).toHaveBeenCalled();
  });

  it("dims the photo more than the moving objects on scroll", () => {
    const { container } = render(<Background />);
    globalThis.scrollY = 5000;
    fireEvent.scroll(globalThis);
    const opacity = (selector) =>
      Number(container.querySelector(selector).style.opacity);
    expect(opacity(".sky-photo")).toBeCloseTo(0.2);
    expect(opacity(".sky-motion")).toBeCloseTo(0.55);
  });

  it("keeps still with reduced motion and follows a change of setting", () => {
    motionQuery.matches = true;
    render(<Background />);
    expect(frames.size).toBe(0);
    motionQuery.matches = false;
    act(() => motionQuery.dispatchEvent(new Event("change")));
    expect(frames.size).toBe(1);
    motionQuery.matches = true;
    act(() => motionQuery.dispatchEvent(new Event("change")));
    expect(frames.size).toBe(0);
  });

  it("pauses while the tab is hidden", () => {
    render(<Background />);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    expect(frames.size).toBe(0);
    hidden.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    expect(frames.size).toBe(1);
  });

  it("resizes the canvas only when the size changes", () => {
    render(<Background />);
    const before = ctx.setTransform.mock.calls.length;
    fireEvent(globalThis, new Event("resize"));
    expect(ctx.setTransform).toHaveBeenCalledTimes(before);
    vi.spyOn(HTMLCanvasElement.prototype, "clientWidth", "get").mockReturnValue(500);
    fireEvent(globalThis, new Event("resize"));
    expect(ctx.setTransform).toHaveBeenCalledTimes(before + 1);
  });

  it("stops on unmount", () => {
    const { unmount } = render(<Background />);
    unmount();
    expect(frames.size).toBe(0);
  });
});
