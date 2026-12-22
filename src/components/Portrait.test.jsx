import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import Portrait, { transformOnto } from "./Portrait.jsx";

let animations;
let motionQuery;

const open = () => {
  render(<Portrait src="/me.webp" largeSrc="/me-large.webp" name="Jan Kowalski" />);
  fireEvent.click(screen.getByRole("button", { name: "Enlarge photo of Jan Kowalski" }));
};
const dialog = () => document.querySelector("dialog");
const shade = () => screen.getByRole("button", { name: "Close photo" });
const finish = () => act(() => animations.at(-2).onfinish());

beforeEach(() => {
  animations = [];
  motionQuery = { matches: false };
  vi.spyOn(globalThis, "matchMedia").mockReturnValue(motionQuery);
  HTMLElement.prototype.animate = vi.fn((_, options) => {
    const animation = { options, cancel: vi.fn(), reverse: vi.fn(), onfinish: null };
    animations.push(animation);
    return animation;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete HTMLElement.prototype.animate;
});

describe("transformOnto", () => {
  it("moves and scales the large photo onto the small one", () => {
    const large = { x: 100, y: 100, width: 600, height: 600 };
    const small = { x: 0, y: 500, width: 150, height: 150 };
    expect(transformOnto(large, small)).toBe("translate(-325px, 175px) scale(0.25)");
  });
});

describe("Portrait", () => {
  it("enlarges on click, using the sharper file", () => {
    open();
    expect(dialog().open).toBe(true);
    expect(dialog().querySelector("img").getAttribute("src")).toBe("/me-large.webp");
    expect(animations[0].options.direction).toBe("normal");
    finish();
    expect(animations[0].cancel).toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
  });

  it("shrinks back on a click outside the photo", () => {
    open();
    finish();
    fireEvent.click(shade());
    fireEvent.click(shade());
    expect(animations).toHaveLength(4);
    expect(animations[2].options.direction).toBe("reverse");
    finish();
    expect(dialog()).toBeNull();
  });

  it("stays open on a click on the photo itself", () => {
    open();
    finish();
    fireEvent.click(dialog().querySelector("img"));
    expect(animations).toHaveLength(2);
    expect(dialog()).not.toBeNull();
  });

  it("turns back halfway when closed while opening, also with Esc", () => {
    open();
    fireEvent(dialog(), new Event("cancel", { cancelable: true }));
    expect(animations).toHaveLength(2);
    expect(animations[0].reverse).toHaveBeenCalled();
    finish();
    expect(dialog()).toBeNull();
  });

  it("opens and closes at once with reduced motion", () => {
    motionQuery.matches = true;
    open();
    expect(animations).toHaveLength(0);
    expect(dialog()).not.toBeNull();
    fireEvent.click(shade());
    expect(dialog()).toBeNull();
  });
});
