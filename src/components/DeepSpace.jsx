import { useEffect, useRef, useState } from "react";
import {
  STOPS,
  createDeepSpace,
  createQuality,
  nearestStop,
  scrollProgress,
  snapToStop,
} from "../utils/deepSpace";

const MAX_PIXEL_RATIO = 1.5;
const EASE_MS = 140;
const START_TIME = 4; // seconds; the pulsar's beams are well placed here
const TEXT_DIM = 0.22;

/** Space with depth: scrolling flies past the objects, the pointer tilts them. */
function DeepSpace() {
  const canvasRef = useRef(null);
  const scrimRef = useRef(null);
  const [stop, setStop] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scrim = scrimRef.current;
    const reduced = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    const quality = createQuality();
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    let draw = createDeepSpace(canvas);
    let frame = 0;
    let last = null;
    let time = START_TIME;
    let progress = null;

    const paint = (elapsed) => {
      const { scrollY, innerWidth, innerHeight, devicePixelRatio } = globalThis;
      const target = scrollProgress(
        scrollY,
        document.documentElement.scrollHeight,
        innerHeight,
      );
      if (reduced.matches) {
        progress = snapToStop(target);
        pointer.x = 0;
        pointer.y = 0;
      } else {
        const ease = 1 - Math.exp(-elapsed / EASE_MS);
        progress = progress === null ? target : progress + (target - progress) * ease;
        pointer.x += (aim.x - pointer.x) * ease * 0.5;
        pointer.y += (aim.y - pointer.y) * ease * 0.5;
        time += elapsed / 1000;
      }
      const reading = Math.min(1, scrollY / (innerHeight * 0.7));
      scrim.style.opacity = reading;
      setStop(nearestStop(progress));
      const scale =
        Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO) * quality(elapsed);
      draw?.({
        width: Math.round((canvas.clientWidth || innerWidth) * scale),
        height: Math.round((canvas.clientHeight || innerHeight) * scale),
        time,
        progress,
        brightness: 1 - reading * TEXT_DIM,
        pointer,
      });
    };

    const tick = (now) => {
      paint(last === null ? 0 : Math.min(now - last, 50));
      last = now;
      frame = requestAnimationFrame(tick);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      last = null;
      if (document.hidden) return;
      if (reduced.matches) paint(0);
      else frame = requestAnimationFrame(tick);
    };

    // Without the loop, scrolling and resizing are the only reasons to repaint.
    const repaintStill = () => {
      if (reduced.matches) paint(0);
    };
    const onPointerMove = (event) => {
      aim.x = event.clientX / globalThis.innerWidth - 0.5;
      aim.y = 0.5 - event.clientY / globalThis.innerHeight;
    };
    const onContextLost = (event) => {
      event.preventDefault();
      draw = null;
    };
    const onContextRestored = () => {
      draw = createDeepSpace(canvas);
      sync();
    };

    sync();
    globalThis.addEventListener("scroll", repaintStill, { passive: true });
    globalThis.addEventListener("resize", repaintStill);
    globalThis.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    return () => {
      cancelAnimationFrame(frame);
      globalThis.removeEventListener("scroll", repaintStill);
      globalThis.removeEventListener("resize", repaintStill);
      globalThis.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="sky-deep" />
      <div ref={scrimRef} className="sky-scrim" />
      <p className="sky-caption">
        <strong>{STOPS[stop].name}</strong>
        {STOPS[stop].fact}
      </p>
    </>
  );
}

export default DeepSpace;
