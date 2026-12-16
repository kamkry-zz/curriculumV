import { describe, it, expect, vi, afterEach } from "vitest";
import {
  drawGenie,
  genieRow,
  nearEdge,
  planGenie,
  snapshotPhoto,
} from "./genie";

const panel = { x: 200, y: 100, width: 900, height: 600 };
const below = { x: 1100, y: 800, width: 60, height: 42 };
const above = { x: 1100, y: 20, width: 60, height: 42 };
const behind = { x: 600, y: 420, width: 60, height: 42 };

afterEach(() => vi.restoreAllMocks());

describe("nearEdge", () => {
  it("picks the side of the panel facing the thumbnail", () => {
    expect(nearEdge(panel, below)).toBe("bottom");
    expect(nearEdge(panel, above)).toBe("top");
  });
});

describe("genieRow", () => {
  it.each([
    ["below", below],
    ["above", above],
    ["behind", behind],
  ])("starts on the panel and lands on a thumbnail %s it", (_, thumb) => {
    const plan = planGenie(panel, thumb);
    for (const v of [0, 0.5, 1]) {
      expect(genieRow(plan, v, 0)).toEqual({
        y: panel.y + v * panel.height,
        left: panel.x,
        right: panel.x + panel.width,
      });
      const end = genieRow(plan, v, 1);
      expect(end.y).toBeCloseTo(thumb.y + v * thumb.height);
      expect(end.left).toBeCloseTo(thumb.x);
      expect(end.right).toBeCloseTo(thumb.x + thumb.width);
    }
  });

  it("narrows the edge nearest the thumbnail first", () => {
    const plan = planGenie(panel, below);
    const width = (v) => {
      const row = genieRow(plan, v, 0.4);
      return row.right - row.left;
    };
    expect(width(1)).toBeLessThan(width(0.5));
    expect(width(0.5)).toBeLessThan(width(0));
  });

  it.each([
    ["below", below],
    ["above", above],
    ["behind", behind],
  ])("never folds the photo for a thumbnail %s the panel", (_, thumb) => {
    const plan = planGenie(panel, thumb);
    for (let t = 0; t <= 1; t += 0.05) {
      let previous = -Infinity;
      for (let v = 0; v <= 1; v += 0.05) {
        const { y } = genieRow(plan, v, t);
        expect(y).toBeGreaterThanOrEqual(previous - 0.5);
        previous = y;
      }
    }
  });

  it("pulls a hidden thumbnail more gently than a distant one", () => {
    expect(planGenie(panel, behind).lag).toBeLessThan(
      planGenie(panel, below).lag,
    );
  });
});

const fakeContext = () => ({
  save: vi.fn(),
  restore: vi.fn(),
  beginPath: vi.fn(),
  closePath: vi.fn(),
  lineTo: vi.fn(),
  clip: vi.fn(),
  transform: vi.fn(),
  drawImage: vi.fn(),
  roundRect: vi.fn(),
});

describe("drawGenie", () => {
  it("draws the whole source in strips inside the outline", () => {
    const ctx = fakeContext();
    const source = { width: 1800, height: 1200 };
    drawGenie(ctx, source, planGenie(panel, below), 0.5);

    expect(ctx.clip).toHaveBeenCalledTimes(1);
    expect(ctx.drawImage).toHaveBeenCalledTimes(300);
    expect(ctx.drawImage.mock.calls[0][2]).toBe(0);
    const last = ctx.drawImage.mock.calls.at(-1);
    expect(last[2] + source.height / 300).toBeCloseTo(source.height);
    expect(ctx.save).toHaveBeenCalledTimes(ctx.restore.mock.calls.length);
  });
});

describe("snapshotPhoto", () => {
  it("renders at device resolution with rounded corners", () => {
    const ctx = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx);
    const img = document.createElement("img");
    const canvas = snapshotPhoto(img, { width: 300, height: 200 }, 2, 10);

    expect([canvas.width, canvas.height]).toEqual([600, 400]);
    expect(ctx.roundRect).toHaveBeenCalledWith(0, 0, 600, 400, 20);
    expect(ctx.drawImage).toHaveBeenCalledWith(img, 0, 0, 600, 400);
  });
});
