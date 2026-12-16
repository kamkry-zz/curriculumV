import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { drawGenie, planGenie, snapshotPhoto } from "../utils/genie";

const OPEN_MS = 620;
const CLOSE_MS = 520;
const PHOTO_RADIUS = 10;
const SWIPE_PX = 44;

const prefersReducedMotion = () =>
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

const Chevron = ({ flip = false }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path
      d={flip ? "M11.5 3.5 6 9l5.5 5.5" : "M6.5 3.5 12 9l-5.5 5.5"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function PhotoGallery({ photos, label }) {
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(false);
  const [index, setIndex] = useState(0);
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const shadeRef = useRef(null);
  const photoRef = useRef(null);
  const thumbRef = useRef(null);
  const swipeStart = useRef(null);
  // progress: 0 = the photo sits in the thumbnail, 1 = fully open
  const motion = useRef({ progress: 0, direction: 0, frame: 0, scene: null });

  const finishClose = useCallback(() => {
    const m = motion.current;
    cancelAnimationFrame(m.frame);
    Object.assign(m, { progress: 0, direction: 0, scene: null });
    if (dialogRef.current?.open) dialogRef.current.close();
    setSettled(false);
    setOpen(false);
    setIndex(0);
  }, []);

  const prepareScene = useCallback(() => {
    const photo = photoRef.current;
    const canvas = canvasRef.current;
    const panel = photo.getBoundingClientRect();
    const scale = Math.min(globalThis.devicePixelRatio || 1, 2);
    canvas.width = Math.round(globalThis.innerWidth * scale);
    canvas.height = Math.round(globalThis.innerHeight * scale);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return {
      ctx,
      source: snapshotPhoto(photo, panel, scale, PHOTO_RADIUS),
      plan: planGenie(panel, thumbRef.current.getBoundingClientRect()),
    };
  }, []);

  const animate = useCallback(
    (direction) => {
      const m = motion.current;
      cancelAnimationFrame(m.frame);
      m.direction = direction;
      const duration = direction > 0 ? OPEN_MS : CLOSE_MS;
      let last = null;

      const paint = () => {
        const { ctx, source, plan } = m.scene;
        ctx.clearRect(0, 0, globalThis.innerWidth, globalThis.innerHeight);
        drawGenie(ctx, source, plan, 1 - m.progress);
        shadeRef.current.style.opacity = m.progress;
      };

      const tick = (now) => {
        const elapsed = last === null ? 0 : Math.min(now - last, 34);
        last = now;
        m.progress = Math.min(
          1,
          Math.max(0, m.progress + (direction * elapsed) / duration),
        );
        paint();
        if (direction > 0 && m.progress === 1) {
          m.direction = 0;
          setSettled(true);
          return;
        }
        if (direction < 0 && m.progress === 0) {
          finishClose();
          return;
        }
        m.frame = requestAnimationFrame(tick);
      };

      paint();
      m.frame = requestAnimationFrame(tick);
    },
    [finishClose],
  );

  // Open once the dialog is in the DOM and the photo has a size to measure.
  useEffect(() => {
    if (!open) return undefined;
    const m = motion.current;
    const dialog = dialogRef.current;
    const photo = photoRef.current;
    let cancelled = false;
    dialog.showModal();

    const start = () => {
      if (cancelled) return;
      if (prefersReducedMotion()) {
        m.progress = 1;
        shadeRef.current.style.opacity = 1;
        setSettled(true);
        return;
      }
      m.scene = prepareScene();
      animate(1);
    };
    // decode() rejects for a broken file; the dialog still opens with its alt text.
    photo.decode().then(start, () => {
      if (cancelled) return;
      m.progress = 1;
      shadeRef.current.style.opacity = 1;
      setSettled(true);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(m.frame);
    };
  }, [open, animate, prepareScene]);

  const close = useCallback(() => {
    const m = motion.current;
    if (m.direction < 0) return;
    const photo = photoRef.current;
    if (m.progress === 0 || prefersReducedMotion() || !photo.naturalWidth) {
      finishClose();
      return;
    }
    // Mid-opening the scene is reused, so the photo turns back where it is.
    if (m.progress === 1) m.scene = prepareScene();
    setSettled(false);
    animate(-1);
  }, [animate, finishClose, prepareScene]);

  const show = useCallback(
    (step) => setIndex((i) => (i + step + photos.length) % photos.length),
    [photos.length],
  );

  useEffect(() => {
    if (!settled) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "ArrowRight") show(1);
      if (event.key === "ArrowLeft") show(-1);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [settled, show]);

  const onPointerUp = (event) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start === null || !settled || photos.length < 2) return;
    const dx = event.clientX - start;
    if (Math.abs(dx) >= SWIPE_PX) show(dx < 0 ? 1 : -1);
  };

  const photo = photos[index];
  const count = `${photos.length} ${photos.length === 1 ? "photo" : "photos"}`;

  return (
    <div className="gallery" data-html2canvas-ignore>
      <button
        type="button"
        className="gallery-stack"
        aria-haspopup="dialog"
        aria-label={`Open ${count} from ${label}`}
        onClick={() => setOpen(true)}
      >
        {photos.map((p, i) => (
          <img
            key={p.src}
            ref={i === 0 ? thumbRef : undefined}
            src={p.src}
            alt=""
            loading="lazy"
            decoding="async"
            className="gallery-thumb"
            style={{ visibility: open && i === 0 ? "hidden" : "visible" }}
          />
        ))}
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          className="gallery-dialog"
          aria-label={`Photos from ${label}`}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onClose={finishClose}
        >
          <figure
            data-gallery-panel
            className="gallery-panel"
            data-settled={settled}
            onPointerDown={(event) => {
              swipeStart.current = event.clientX;
            }}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              swipeStart.current = null;
            }}
          >
            <img
              ref={photoRef}
              src={photo.src}
              alt={photo.alt}
              draggable="false"
              className="gallery-photo"
            />
            <figcaption className="gallery-caption">
              <p aria-live="polite">
                {photo.caption}
                <span>
                  {label}, {index + 1} of {photos.length}
                </span>
              </p>
              <div className="gallery-controls">
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Previous photo"
                      onClick={() => show(-1)}
                    >
                      <Chevron flip />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Next photo"
                      onClick={() => show(1)}
                    >
                      <Chevron />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close photos"
                  onClick={close}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                    aria-hidden="true"
                  >
                    <path
                      d="m4 4 10 10M14 4 4 14"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </figcaption>
          </figure>
          {/* Everything outside the photo. Last in the DOM, so the dialog
              gives its first focus to the visible controls. */}
          <button
            ref={shadeRef}
            type="button"
            tabIndex={-1}
            aria-label="Close gallery"
            className="gallery-shade"
            style={{ opacity: 0 }}
            onClick={close}
          />
          <canvas
            ref={canvasRef}
            className="gallery-canvas"
            data-settled={settled}
          />
        </dialog>
      )}
    </div>
  );
}

Chevron.propTypes = { flip: PropTypes.bool };

PhotoGallery.propTypes = {
  label: PropTypes.string.isRequired,
  photos: PropTypes.arrayOf(
    PropTypes.shape({
      src: PropTypes.string.isRequired,
      alt: PropTypes.string,
      caption: PropTypes.string,
    }),
  ).isRequired,
};

export default PhotoGallery;
