import { useEffect } from 'react';

/**
 * Exact "Mirip Apple" (blur 5px, tint 1%) Liquid Glass preset ported verbatim from
 * apple-liquid-glass-blur5-tint1.html:
 * Blur 5px, saturasi 160%, kecerahan 105%, refraksi 70, lebar tepi 30px,
 * kurva 2.2, aberasi kromatik 2, radius 28px, tint 1%, kilau 55%.
 * Dynamically generates per-element userSpaceOnUse SVG displacement maps matching exact live
 * element dimensions (supports dynamically mounted React elements via MutationObserver + ResizeObserver).
 */
const PRESET = {
  blur: 5,
  sat: 160,
  bright: 105,
  refract: 70,
  bezel: 30,
  curve: 2.2,
  ca: 2,
} as const;

function buildDisplacementMap(w: number, h: number, radius: number, bezel: number, curve: number): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const r = Math.min(radius, w / 2, h / 2);
  const b = Math.max(0.001, Math.min(bezel, w / 2, h / 2));

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const px = i + 0.5 - w / 2;
      const py = j + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r);
      const qy = Math.abs(py) - (h / 2 - r);

      let nx: number;
      let ny: number;
      let dist: number;
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy);
        dist = l - r;
        nx = (Math.sign(px) * qx) / l;
        ny = (Math.sign(py) * qy) / l;
      } else if (qx > qy) {
        dist = qx - r;
        nx = Math.sign(px);
        ny = 0;
      } else {
        dist = qy - r;
        nx = 0;
        ny = Math.sign(py);
      }

      const depth = -dist;
      const m = depth >= 0 && depth < b ? Math.pow(1 - depth / b, curve) : 0;
      const k = (j * w + i) * 4;
      d[k] = 128 + nx * m * 127;
      d[k + 1] = 128 + ny * m * 127;
      d[k + 2] = 128;
      d[k + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

function buildFilterMarkup(
  id: string,
  w: number,
  h: number,
  map: string,
  scale: number,
  ca: number
): string {
  const k = ca * 0.04;
  const ch = (n: string, mat: string, s: number) =>
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${s.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/>` +
    `<feColorMatrix in="d${n}" type="matrix" values="${mat}" result="${n}"/>`;

  return (
    `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>` +
    ch('r', '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', scale * (1 + k)) +
    ch('g', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', scale) +
    ch('b', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', scale * (1 - k)) +
    `<feBlend in="r" in2="g" mode="screen" result="rg"/>` +
    `<feBlend in="rg" in2="b" mode="screen"/>` +
    `</filter>`
  );
}

export function LiquidGlassFilter() {
  useEffect(() => {
    const refractionSupported =
      /Chrome\//.test(navigator.userAgent) && !/Firefox|FxiOS/.test(navigator.userAgent);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.style.pointerEvents = 'none';
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);

    let version = 0;
    let rafId = 0;
    const observed = new WeakSet<Element>();
    const lastSizeSig = new WeakMap<Element, string>();

    const applyAll = (force = false) => {
      rafId = 0;
      const els = Array.from(document.querySelectorAll<HTMLElement>('.liquid-glass'));

      // Skip redundant rebuild if exact same elements & pixel dimensions are already applied
      if (!force && els.length > 0) {
        let changed = false;
        for (const el of els) {
          const w = el.offsetWidth;
          const h = el.offsetHeight;
          const rCss = getComputedStyle(el).borderTopLeftRadius;
          const sig = `${w}x${h}:${rCss}`;
          if (lastSizeSig.get(el) !== sig || !el.style.backdropFilter) {
            changed = true;
            break;
          }
        }
        if (!changed) return;
      }

      version++;
      let markup = '';

      els.forEach((el, i) => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (!w || !h) return;

        const minD = Math.min(w, h);
        const radiusCss = getComputedStyle(el).borderTopLeftRadius;
        const radius = radiusCss.includes('%')
          ? minD / 2
          : Math.min(parseFloat(radiusCss) || 0, minD / 2);
        const bezel = Math.min(PRESET.bezel, minD / 2);
        const base = `blur(${PRESET.blur}px)`;
        const post = `saturate(${PRESET.sat}%) brightness(${PRESET.bright}%)`;

        let value = `${base} ${post}`;
        if (refractionSupported) {
          const id = `lg-${version}-${i}`;
          const scale = PRESET.refract * Math.max(0.35, Math.min(1, minD / 100));
          const map = buildDisplacementMap(w, h, radius, bezel, PRESET.curve);
          markup += buildFilterMarkup(id, w, h, map, scale, PRESET.ca);
          value = `${base} url(#${id}) ${post}`;
        }

        el.style.backdropFilter = value;
        if (!refractionSupported) {
          (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = value;
        }
        lastSizeSig.set(el, `${w}x${h}:${radiusCss}`);
      });

      defs.innerHTML = markup;
    };

    const scheduleApply = (force = false) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => applyAll(force));
    };

    const ro = new ResizeObserver(() => scheduleApply(false));

    const syncObservers = () => {
      let foundNew = false;
      document.querySelectorAll('.liquid-glass').forEach((el) => {
        if (!observed.has(el)) {
          observed.add(el);
          ro.observe(el);
          foundNew = true;
        }
      });
      if (foundNew) scheduleApply(true);
    };

    const mo = new MutationObserver(() => syncObservers());
    mo.observe(document.body, { childList: true, subtree: true });

    syncObservers();
    scheduleApply(true);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      mo.disconnect();
      ro.disconnect();
      svg.remove();
    };
  }, []);

  return null;
}
