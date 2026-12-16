import { useEffect, useRef } from "react";

// The sky itself is a photograph (see .sky-photo in index.css). This canvas
// only adds what a camera cannot hold still: scintillating stars, bright ones
// that flare with diffraction spikes, meteors shedding sparks, satellites
// glinting in sunlight and, now and then, a comet.

const STAR_DENSITY = 1 / 26000;
const STAR_TINTS = ["255,244,228", "226,232,255", "255,226,196"];
const FLARE_TINTS = ["196,214,255", "255,236,208", "255,206,168", "255,208,222"];
const PHOTO_FLOOR = 0.2;
const MOTION_FLOOR = 0.55;

const between = ([min, max]) => min + Math.random() * (max - min);

/** Brightness for a scroll position: full in the hero, `floor` behind text. */
export function dimmed(scrollY, viewportHeight, floor) {
  const p = Math.min(1, Math.max(0, scrollY / (viewportHeight * 0.75)));
  return 1 - p * (1 - floor);
}

export function createStars(w, h) {
  return Array.from({ length: Math.round(w * h * STAR_DENSITY) }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.5 + Math.random() ** 3 * 1.1,
    tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
    speed: 0.6 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
  }));
}

export function createMeteor(w, h, now) {
  const angle = Math.PI * (0.16 + Math.random() * 0.16);
  const direction = Math.random() < 0.5 ? -1 : 1;
  const length = Math.hypot(w, h) * (0.18 + Math.random() * 0.14);
  return {
    x: w * (0.2 + Math.random() * 0.6),
    y: h * (0.05 + Math.random() * 0.3),
    dx: Math.cos(angle) * length * direction,
    dy: Math.sin(angle) * length,
    born: now,
    life: 760 + Math.random() * 480,
    sparks: Array.from({ length: 14 }, () => ({
      at: 0.25 + Math.random() * 0.6,
      drift: (Math.random() - 0.5) * 46,
      fall: 8 + Math.random() * 26,
      r: 0.5 + Math.random() * 0.8,
    })),
  };
}

export function createFlare(w, h, now) {
  return {
    x: w * (0.04 + Math.random() * 0.92),
    y: h * (0.06 + Math.random() * 0.84),
    size: 14 + Math.random() ** 2 * 30,
    tint: FLARE_TINTS[Math.floor(Math.random() * FLARE_TINTS.length)],
    phase: Math.random() * Math.PI * 2,
    born: now,
    life: 1800 + Math.random() * 1600,
  };
}

export function createComet(w, h, now) {
  const leftToRight = Math.random() < 0.5;
  const reach = w + 520;
  return {
    x: leftToRight ? -40 : w + 40,
    y: h * (0.1 + Math.random() * 0.25),
    dx: leftToRight ? reach : -reach,
    dy: h * (0.12 + Math.random() * 0.2),
    tail: Math.min(260, 120 + w * 0.1),
    born: now,
    life: 24000 + Math.random() * 8000,
  };
}

export function createSatellite(w, h, now) {
  const leftToRight = Math.random() < 0.5;
  return {
    x: leftToRight ? -10 : w + 10,
    y: h * (0.15 + Math.random() * 0.5),
    dx: (w + 20) * (leftToRight ? 1 : -1),
    dy: h * (Math.random() - 0.5) * 0.4,
    flare: 0.3 + Math.random() * 0.4,
    born: now,
    life: 15000 + Math.random() * 6000,
  };
}

export function drawStars(ctx, stars, now) {
  for (const s of stars) {
    // Two incommensurate waves read as air turbulence rather than a pulse.
    const t = now / 1000;
    const flicker =
      Math.sin(t * s.speed * 2 + s.phase) * 0.6 +
      Math.sin(t * s.speed * 4.7 + s.phase * 1.7) * 0.4;
    ctx.fillStyle = `rgba(${s.tint},${(0.48 + flicker * 0.36).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlow(ctx, x, y, r, tint, alpha) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(${tint},${alpha})`);
  glow.addColorStop(0.25, `rgba(${tint},${alpha * 0.35})`);
  glow.addColorStop(1, `rgba(${tint},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// A soft needle of light, used for spikes and tails.
function drawNeedle(ctx, from, to, near, far, tint, alpha) {
  const line = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  line.addColorStop(0, `rgba(${tint},${alpha})`);
  line.addColorStop(0.3, `rgba(${tint},${alpha * 0.4})`);
  line.addColorStop(1, `rgba(${tint},0)`);
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const nx = -(to.y - from.y) / length;
  const ny = (to.x - from.x) / length;
  ctx.fillStyle = line;
  ctx.beginPath();
  ctx.moveTo(from.x + nx * near, from.y + ny * near);
  ctx.lineTo(to.x + nx * far, to.y + ny * far);
  ctx.lineTo(to.x - nx * far, to.y - ny * far);
  ctx.lineTo(from.x - nx * near, from.y - ny * near);
  ctx.closePath();
  ctx.fill();
}

/** A star catching the light: core, halo and the spikes a telescope adds. */
export function drawFlare(ctx, f, now) {
  const p = (now - f.born) / f.life;
  if (p < 0 || p >= 1) return;
  const shimmer = 0.82 + 0.18 * Math.sin(now / 70 + f.phase);
  const power = Math.sin(Math.PI * p) ** 2 * shimmer;
  const reach = f.size * (0.4 + 0.6 * power);
  drawGlow(ctx, f.x, f.y, reach * 0.8, f.tint, 0.6 * power);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const tip = {
      x: f.x + Math.cos(angle) * reach,
      y: f.y + Math.sin(angle) * reach,
    };
    drawNeedle(ctx, f, tip, 0.9, 0.1, f.tint, 0.9 * power);
  }
  drawGlow(ctx, f.x, f.y, 3.2, "255,253,248", power);
}

export function drawMeteor(ctx, m, now) {
  const p = (now - m.born) / m.life;
  if (p < 0 || p >= 1) return;
  const at = (q) => ({ x: m.x + m.dx * q, y: m.y + m.dy * q });
  const head = at(p);
  const brightness = Math.sin(Math.PI * p) ** 0.7;
  drawNeedle(ctx, head, at(Math.max(0, p - 0.5)), 1.5, 0.1, "214,228,255", brightness);
  for (const s of m.sparks) {
    const age = (p - s.at) / 0.28;
    if (age < 0 || age >= 1) continue;
    const from = at(s.at);
    ctx.fillStyle = `rgba(255,214,160,${0.85 * (1 - age)})`;
    ctx.beginPath();
    ctx.arc(from.x + s.drift * age, from.y + s.fall * age, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGlow(ctx, head.x, head.y, 13, "200,220,255", 0.6 * brightness);
  drawGlow(ctx, head.x, head.y, 3.4, "255,252,244", brightness);
}

// Stacked needles of shrinking width, so the tail has no hard edge.
function drawTail(ctx, from, to, far, tint, alpha) {
  for (const share of [1, 0.75, 0.5, 0.28, 0.12]) {
    drawNeedle(ctx, from, to, 1 + share, far * share, tint, alpha / 4);
  }
}

/** Pale coma, a straight blue ion tail and a broader warm dust tail. */
export function drawComet(ctx, c, now) {
  const p = (now - c.born) / c.life;
  if (p < 0 || p >= 1) return;
  const head = { x: c.x + c.dx * p, y: c.y + c.dy * p };
  const back = Math.atan2(-c.dy, -c.dx);
  const tip = (angle, length) => ({
    x: head.x + Math.cos(angle) * length,
    y: head.y + Math.sin(angle) * length,
  });
  const breath = 0.92 + 0.08 * Math.sin(now / 900);
  const bend = c.dx > 0 ? 0.11 : -0.11;
  drawTail(ctx, head, tip(back - bend, c.tail * 0.75), 20, "255,226,188", 0.5 * breath);
  drawTail(ctx, head, tip(back, c.tail), 7, "168,204,255", 0.8 * breath);
  drawGlow(ctx, head.x, head.y, 17, "190,222,255", 0.6 * breath);
  drawGlow(ctx, head.x, head.y, 4.5, "255,253,246", 1);
}

export function drawSatellite(ctx, s, now) {
  const p = (now - s.born) / s.life;
  if (p < 0 || p >= 1) return;
  // Sunlight glints off a panel once per pass.
  const flare = Math.exp(-(((p - s.flare) / 0.035) ** 2));
  const fade = Math.min(1, p * 8, (1 - p) * 8);
  const x = s.x + s.dx * p;
  const y = s.y + s.dy * p;
  if (flare > 0.05) drawGlow(ctx, x, y, 20 * flare, "255,240,208", 0.9 * flare);
  ctx.fillStyle = `rgba(255,250,240,${fade * (0.6 + 0.4 * flare)})`;
  ctx.beginPath();
  ctx.arc(x, y, 1 + flare * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

// first: delay before the opening appearance; gap: range between later ones
const SCHEDULE = [
  { create: createFlare, draw: drawFlare, first: 600, gap: [900, 2400] },
  { create: createMeteor, draw: drawMeteor, first: 2000, gap: [4000, 9000] },
  { create: createSatellite, draw: drawSatellite, first: 5000, gap: [16000, 28000] },
  { create: createComet, draw: drawComet, first: 9000, gap: [45000, 80000] },
];

function Background() {
  const photoRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const photo = photoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduced = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let frame = 0;
    let stars = [];
    let objects = [];
    const due = SCHEDULE.map(() => 0);

    const resize = () => {
      const width = canvas.clientWidth || globalThis.innerWidth;
      const height = canvas.clientHeight || globalThis.innerHeight;
      if (width === w && height === h) return;
      w = width;
      h = height;
      const scale = Math.min(globalThis.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      stars = createStars(w, h);
    };

    const draw = (now) => {
      ctx.clearRect(0, 0, w, h);
      drawStars(ctx, stars, now);
      objects = objects.filter(({ item }) => now < item.born + item.life);
      SCHEDULE.forEach((kind, i) => {
        if (now < due[i]) return;
        objects.push({ item: kind.create(w, h, now), draw: kind.draw });
        due[i] = now + between(kind.gap);
      });
      for (const object of objects) object.draw(ctx, object.item, now);
      frame = requestAnimationFrame(draw);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const dim = () => {
      const { scrollY, innerHeight } = globalThis;
      photo.style.opacity = dimmed(scrollY, innerHeight, PHOTO_FLOOR);
      canvas.style.opacity = dimmed(scrollY, innerHeight, MOTION_FLOOR);
    };

    const sync = () => {
      const shouldRun = !reduced.matches && !document.hidden;
      if (shouldRun && !frame) {
        const now = performance.now();
        SCHEDULE.forEach((kind, i) => {
          due[i] = now + kind.first;
        });
        frame = requestAnimationFrame(draw);
      } else if (!shouldRun && frame) {
        stop();
        ctx.clearRect(0, 0, w, h);
      }
    };

    dim();
    resize();
    sync();
    globalThis.addEventListener("resize", resize);
    globalThis.addEventListener("scroll", dim, { passive: true });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);

    return () => {
      stop();
      globalThis.removeEventListener("resize", resize);
      globalThis.removeEventListener("scroll", dim);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  return (
    <div className="sky" aria-hidden="true">
      <div ref={photoRef} className="sky-photo" />
      <canvas ref={canvasRef} className="sky-motion" />
      <div className="sky-horizon" />
    </div>
  );
}

export default Background;
