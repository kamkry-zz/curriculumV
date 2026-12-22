import { describe, it, expect, vi } from "vitest";
import {
  STOPS,
  createDeepSpace,
  createQuality,
  nearestStop,
  scrollProgress,
  snapToStop,
} from "./deepSpace";

const fakeGl = (linked = true) =>
  new Proxy(
    { getProgramParameter: () => linked, getUniformLocation: (_, name) => name },
    {
      get(target, key) {
        if (key === key.toUpperCase()) return key;
        target[key] ??= vi.fn(() => ({}));
        return target[key];
      },
    },
  );
const canvasWith = (gl) => ({ width: 0, height: 0, getContext: () => gl });

describe("camera position", () => {
  it("follows the scroll position and stays within the page", () => {
    expect(scrollProgress(0, 5000, 1000)).toBe(0);
    expect(scrollProgress(2000, 5000, 1000)).toBe(0.5);
    expect(scrollProgress(-50, 5000, 1000)).toBe(0);
    expect(scrollProgress(9000, 5000, 1000)).toBe(1);
    expect(scrollProgress(0, 800, 1000)).toBe(0);
  });

  it("finds the nearest object", () => {
    expect([0, 0.3, 0.7, 1].map(nearestStop)).toEqual([0, 1, 2, 3]);
    expect(STOPS[nearestStop(1)].name).toBe("Black hole");
    expect(snapToStop(0.3)).toBeCloseTo(1 / 3);
  });
});

describe("createQuality", () => {
  it("drops only after many late frames and never below half", () => {
    const quality = createQuality();
    for (let i = 0; i < 30; i++) expect(quality(50)).toBe(1);
    expect(quality(50)).toBeCloseTo(0.83);
    for (let i = 0; i < 500; i++) quality(50);
    expect(quality(16)).toBe(0.5);
  });

  it("forgives single late frames", () => {
    const quality = createQuality();
    for (let i = 0; i < 300; i++) quality(i % 4 ? 16 : 50);
    expect(quality(16)).toBe(1);
  });
});

describe("createDeepSpace", () => {
  it("returns null without WebGL or when the shader does not link", () => {
    expect(createDeepSpace(canvasWith(null))).toBeNull();
    expect(createDeepSpace(canvasWith(fakeGl(false)))).toBeNull();
  });

  it("sizes the canvas and draws one frame from the given state", () => {
    const gl = fakeGl();
    const canvas = canvasWith(gl);
    const draw = createDeepSpace(canvas);
    const scene = {
      width: 300,
      height: 200,
      time: 4,
      progress: 0.5,
      brightness: 0.8,
      pointer: { x: 0.1, y: -0.2 },
    };
    draw(scene);
    draw(scene);
    expect([canvas.width, canvas.height]).toEqual([300, 200]);
    expect(gl.uniform1f).toHaveBeenCalledWith("uScroll", 0.5);
    expect(gl.uniform2f).toHaveBeenCalledWith("uPtr", 0.1, -0.2);
    expect(gl.drawArrays).toHaveBeenCalledTimes(2);
  });
});
