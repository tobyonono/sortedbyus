// The painted ground: brushwork in one colour, with soft darker patches and one or two thin strokes of a deeper
// shade, canvas weave and film grain on top. Ported from scripts/texture-study (stroke mode, as on the service
// page heroes). Everything random comes from one seed, so the same colour and seed always give the same picture.

type RGB = [number, number, number];
type Surface = OffscreenCanvas | HTMLCanvasElement;

// an OffscreenCanvas where there is one, so the painting can run in a worker (texture.worker.ts)
const surface = (w: number, h: number): Surface => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return cv;
};
const context = (cv: Surface) => cv.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Paint a W×H texture. `light` is the ground, `dark` its patches, `accent` the strokes laid on at `strength`. */
export function paintTexture(seed: number, light: RGB, dark: RGB, accent: RGB, W: number, H: number, strength = 0.6): Surface {
  // spatial sizes were tuned at 1080 wide
  const S = W / 1080;
  let a = seed;
  const rnd = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const range = (lo: number, hi: number) => lo + (hi - lo) * rnd();
  const corner = (ix: number, iy: number, s: number) => {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(s + seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x: number, y: number, s = 0) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const p = corner(ix, iy, s), q = corner(ix + 1, iy, s), r = corner(ix, iy + 1, s), t = corner(ix + 1, iy + 1, s);
    return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v;
  };
  const fbm = (x: number, y: number, s = 0, oct = 4) => {
    let sum = 0, amp = 0.5, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += amp * noise(x, y, s + i * 17);
      norm += amp;
      x *= 2;
      y *= 2;
      amp *= 0.5;
    }
    return sum / norm;
  };

  // one paint brushed onto a hidden canvas: strokes steered by smooth noise, each drawn as thin bristle lines
  const brush = (rgb: RGB, o: { strokes: number; lean: number; wander: number; tone: number; noiseSeed: number }) => {
    const ctx = context(surface(W, H));
    ctx.fillStyle = `rgb(${rgb.join(",")})`;
    ctx.fillRect(0, 0, W, H);
    ctx.lineCap = "round";
    const count = Math.round(o.strokes * 4 * ((W * H) / (1080 * 1350)));
    for (let s = 0; s < count; s++) {
      let x = range(-60, W + 60), y = range(-60, H + 60);
      const brushWidth = range(10, 34) * S;
      const bristles = Math.round(range(7, 16));
      const steps = Math.round(range(10, 44));
      const path: [number, number, number][] = [];
      for (let i = 0; i < steps; i++) {
        const ang = o.lean + (fbm(x / (420 * S), y / (420 * S), o.noiseSeed, 3) - 0.5) * o.wander;
        path.push([x, y, ang]);
        x += Math.cos(ang) * 7 * S;
        y += Math.sin(ang) * 7 * S;
      }
      const load = range(-o.tone, o.tone);
      for (let b = 0; b < bristles; b++) {
        const off = range(-brushWidth / 2, brushWidth / 2);
        const from = Math.floor(range(0, steps * 0.3));
        const to = steps - Math.floor(range(0, steps * 0.3));
        if (to - from < 2) continue;
        const k = load + range(-o.tone * 0.5, o.tone * 0.5);
        const c = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v + k))));
        ctx.strokeStyle = `rgba(${c.join(",")},${range(0.08, 0.2).toFixed(3)})`;
        ctx.lineWidth = range(0.6, 2.4) * Math.max(0.7, S);
        ctx.beginPath();
        for (let i = from; i < to; i++) {
          const [px, py, ang] = path[i];
          const bx = px + Math.cos(ang + Math.PI / 2) * off, by = py + Math.sin(ang + Math.PI / 2) * off;
          if (i === from) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
    }
    return ctx.getImageData(0, 0, W, H).data;
  };

  const lean = range(0.95, 1.2);
  const lightPaint = brush(light, { strokes: 1500, lean, wander: 2.2, tone: 4, noiseSeed: 3 });
  // one or two broad strokes: each runs along its own line, bows a little, loads heavy at the start and dries out
  const marks: { x: number; y: number; c: number; s: number; len: number; half: number; bow: number; ph: number; k: number }[] = [];
  const n = rnd() < 0.55 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const ang = range(-0.5, 1.25);
    marks.push({
      x: W * range(0.25, 0.75), y: H * range(0.2, 0.8), c: Math.cos(ang), s: Math.sin(ang),
      len: (k ? range(0.35, 0.6) : range(0.6, 1.0)) * W,
      half: (k ? range(60, 100) : range(120, 190)) * (W / 1400),
      bow: range(-70, 70) * S, ph: range(0, 3), k: k * 7 + 1,
    });
  }
  const accentPaint = brush(accent, { strokes: 1500, lean: Math.atan2(marks[0].s, marks[0].c), wander: 1.0, tone: 5, noiseSeed: 13 });

  const canvas = surface(W, H);
  const out = context(canvas);
  const img = out.createImageData(W, H);
  const px = img.data;
  const EDGE = 64 * S;
  const ca = Math.cos(lean), sa = Math.sin(lean);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const X = x / S, Y = y / S; // noise is sampled in the 1080-wide units it was tuned in
      const along = X * ca + Y * sa, across = -X * sa + Y * ca;
      const streak = fbm(along / 60, across / 5, 31, 2);
      const speck = rnd();
      const band = 0.5 * noise(X / 380 + 4, Y / 2400, 41) + 0.5 * noise(X / 2400, Y / 300 + 9, 43);
      const wob = noise(x / 37, y / 37, 51) * 2;
      const weave = 0.5 * Math.sin((x + wob) * 2.1) + 0.5 * Math.sin((y + wob) * 2.1);
      const fine = (rnd() - 0.5) * 7;
      let on = 0;
      for (const m of marks) {
        const dx = x - m.x, dy = y - m.y;
        const u = dx * m.c + dy * m.s, w = -dx * m.s + dy * m.c;
        const t = u / m.len + 0.5;
        if (t < -0.02 || t > 1.02) continue;
        const centre = m.bow * Math.sin(t * Math.PI + m.ph) + (fbm(u / (300 * S), m.k, 61, 2) - 0.5) * 60 * S;
        const half = m.half * (0.75 + 0.5 * fbm(u / (220 * S), m.k + 5, 63, 2));
        const side = smooth(-EDGE * 1.1, EDGE * 1.1, half - Math.abs(w - centre));
        const ends = smooth(0, 0.18, t) * (1 - smooth(0.35, 1, t) * 0.97);
        const bristle = fbm(u / (170 * S), (w - centre) / (3.2 * S), 65 + m.k, 2);
        if (side * ends > (0.55 * speck + 0.45 * bristle) * 0.9 + 0.05) {
          on = 1;
          break;
        }
      }
      const soft = smooth(0.48, 0.66, band + (speck - 0.5) * 0.12 + (streak - 0.5) * 0.06) * 0.5;
      for (let c = 0; c < 3; c++) {
        const ground = lightPaint[i + c] + (dark[c] - light[c]) * soft;
        const v = (on ? ground + (accentPaint[i + c] - ground) * strength : ground) + weave * 2.4;
        px[i + c] = Math.max(0, Math.min(255, v + fine));
      }
      px[i + 3] = 255;
    }
  }
  out.putImageData(img, 0, 0);
  return canvas;
}
