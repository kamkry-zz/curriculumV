import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";

const ZOOM_MS = 420;
const EASING = "cubic-bezier(0.3, 0, 0.1, 1)";

const canAnimate = (element) =>
  typeof element.animate === "function" &&
  !globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The transform that puts the enlarged photo exactly over the small one. */
export function transformOnto(large, small) {
  const x = small.x + small.width / 2 - (large.x + large.width / 2);
  const y = small.y + small.height / 2 - (large.y + large.height / 2);
  return `translate(${x}px, ${y}px) scale(${small.width / large.width})`;
}

/** Round photo that grows on click and shrinks back on a click outside it. */
function Portrait({ src, largeSrc, name }) {
  const [open, setOpen] = useState(false);
  const thumbRef = useRef(null);
  const dialogRef = useRef(null);
  const photoRef = useRef(null);
  const shadeRef = useRef(null);
  const motion = useRef({ animations: [], closing: false });

  const finishClose = useCallback(() => {
    motion.current = { animations: [], closing: false };
    if (dialogRef.current?.open) dialogRef.current.close();
    setOpen(false);
  }, []);

  const animate = useCallback(
    (direction) => {
      const photo = photoRef.current;
      const onto = transformOnto(
        photo.getBoundingClientRect(),
        thumbRef.current.getBoundingClientRect(),
      );
      const options = {
        duration: ZOOM_MS,
        easing: EASING,
        direction,
        fill: "both",
      };
      const zoom = photo.animate(
        [
          { transform: onto, borderRadius: "50%" },
          { transform: "none", borderRadius: "24px" },
        ],
        options,
      );
      const fade = shadeRef.current.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        options,
      );
      zoom.onfinish = () => {
        if (motion.current.closing) {
          finishClose();
          return;
        }
        // The open state is the plain CSS, so it follows a window resize.
        zoom.cancel();
        fade.cancel();
        motion.current.animations = [];
      };
      motion.current.animations = [zoom, fade];
    },
    [finishClose],
  );

  useEffect(() => {
    if (!open) return undefined;
    dialogRef.current.showModal();
    if (canAnimate(photoRef.current)) animate("normal");
    return () => motion.current.animations.forEach((a) => a.cancel());
  }, [open, animate]);

  const close = useCallback(() => {
    const m = motion.current;
    if (m.closing) return;
    if (!canAnimate(photoRef.current)) {
      finishClose();
      return;
    }
    m.closing = true;
    // Mid-opening the photo turns back from where it is.
    if (m.animations.length > 0) m.animations.forEach((a) => a.reverse());
    else animate("reverse");
  }, [animate, finishClose]);

  return (
    <>
      <button
        type="button"
        className="portrait portrait-button"
        aria-haspopup="dialog"
        aria-label={`Enlarge photo of ${name}`}
        onClick={() => setOpen(true)}
      >
        <img
          ref={thumbRef}
          src={src}
          alt={name}
          style={{ visibility: open ? "hidden" : "visible" }}
        />
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          className="portrait-dialog"
          aria-label={`Photo of ${name}`}
          data-html2canvas-ignore
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onClose={finishClose}
        >
          <button
            ref={shadeRef}
            type="button"
            className="portrait-shade"
            aria-label="Close photo"
            onClick={close}
          />
          {/* The small photo shows underneath until the large one has loaded. */}
          <img
            ref={photoRef}
            src={largeSrc}
            alt={name}
            className="portrait-large"
            style={{ backgroundImage: `url("${src}")` }}
          />
        </dialog>
      )}
    </>
  );
}

Portrait.propTypes = {
  src: PropTypes.string.isRequired,
  largeSrc: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
};

export default Portrait;
