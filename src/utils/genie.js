// Geometry for the macOS-like "genie" effect. The picture is cut into
// horizontal strips; the strips nearest the thumbnail leave first, and every
// strip narrows ahead of its own travel, which bends the sides into a funnel.

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (p) => p * p * p * (p * (p * 6 - 15) + 10);

const WIDTH_LAG = 0.9;
const WIDTH_LEAD = 1.35;
const LAG_STEPS = [1.1, 0.8, 0.55, 0.35, 0.2, 0.1, 0];
const PROBE = 24;
const MIN_LEAN_HEIGHT = 0.25;

/** Which edge of the panel gets pulled first: the one nearest the thumbnail. */
export function nearEdge(panel, thumb) {
  const panelMid = panel.y + panel.height / 2;
  const thumbMid = thumb.y + thumb.height / 2;
  return thumbMid >= panelMid ? "bottom" : "top";
}

function rowY(panel, thumb, v, t, near, lag) {
  const distance = near === "bottom" ? 1 - v : v;
  const p = ease(clamp01(t * (1 + lag) - distance * lag));
  return lerp(panel.y + v * panel.height, thumb.y + v * thumb.height, p);
}

function keepsOrder(panel, thumb, near, lag) {
  for (let step = 1; step < PROBE; step++) {
    let previous = -Infinity;
    for (let row = 0; row <= PROBE; row++) {
      const y = rowY(panel, thumb, row / PROBE, step / PROBE, near, lag);
      if (y < previous - 0.01) return false;
      previous = y;
    }
  }
  return true;
}

/**
 * The strongest stretch that never folds the picture over itself. A thumbnail
 * hidden behind the panel gets a gentler pull than one below or above it.
 */
export function planGenie(panel, thumb) {
  const near = nearEdge(panel, thumb);
  const lag = LAG_STEPS.find((l) => keepsOrder(panel, thumb, near, l)) ?? 0;
  return { panel, thumb, near, lag };
}

/** One horizontal line of the picture at progress t (0 = panel, 1 = thumbnail). */
export function genieRow({ panel, thumb, near, lag }, v, t) {
  const distance = near === "bottom" ? 1 - v : v;
  const w = ease(
    clamp01(t * WIDTH_LEAD * (1 + WIDTH_LAG) - distance * WIDTH_LAG),
  );
  return {
    y: rowY(panel, thumb, v, t, near, lag),
    left: lerp(panel.x, thumb.x, w),
    right: lerp(panel.x + panel.width, thumb.x + thumb.width, w),
  };
}

export function drawGenie(ctx, source, plan, t) {
  const strips = Math.max(60, Math.ceil(plan.panel.height / 2));
  const stripHeight = source.height / strips;
  const rows = Array.from({ length: strips + 1 }, (_, i) =>
    genieRow(plan, i / strips, t),
  );

  // Clipping to the curved outline keeps the edges smooth; the strips alone
  // would show as tiny stairs.
  ctx.save();
  ctx.beginPath();
  for (const row of rows) ctx.lineTo(row.left, row.y);
  for (const row of rows.toReversed()) ctx.lineTo(row.right, row.y);
  ctx.closePath();
  ctx.clip();

  for (let i = 0; i < strips; i++) {
    const top = rows[i];
    const bottom = rows[i + 1];
    const height = bottom.y - top.y;
    const width = Math.max(top.right - top.left, bottom.right - bottom.left);
    const topMid = (top.left + top.right) / 2;
    const bottomMid = (bottom.left + bottom.right) / 2;
    // Leaning each strip towards the next keeps lines inside the photo whole.
    const lean = height > MIN_LEAN_HEIGHT ? (bottomMid - topMid) / height : 0;
    // Each strip runs a pixel into the next one, with the matching slice of
    // the photo, so no hairline shows between them.
    const slice = height > 1 ? stripHeight * (1 + 1 / height) : stripHeight;
    ctx.save();
    ctx.transform(1, 0, lean, 1, topMid, top.y);
    ctx.drawImage(
      source,
      0,
      i * stripHeight,
      source.width,
      slice,
      -width / 2,
      0,
      width,
      height + 1,
    );
    ctx.restore();
  }
  ctx.restore();
}

/** Rounded copy of the photo at on-screen resolution, used as the strip source. */
export function snapshotPhoto(img, { width, height }, scale, radius) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, radius * scale);
  ctx.clip();
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}
