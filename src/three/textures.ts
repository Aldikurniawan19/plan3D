import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function getEpoxyFloorTexture(): THREE.CanvasTexture {
  const key = 'epoxy-floor-pixar';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#EAE2CC';
  ctx.fillRect(0, 0, 512, 512);

  const rad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  rad.addColorStop(0, 'rgba(255, 252, 245, 0.22)');
  rad.addColorStop(1, 'rgba(180, 168, 140, 0.08)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(120, 112, 92, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = finalizeTexture(c, 8, 7, true);
  textureCache.set(key, tex);
  return tex;
}

export function getConcreteFloorTexture(): THREE.CanvasTexture {
  const key = 'concrete-floor-pixar';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#A6B2C0';
  ctx.fillRect(0, 0, 512, 512);

  const rad = ctx.createRadialGradient(256, 256, 30, 256, 256, 350);
  rad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  rad.addColorStop(1, 'rgba(51, 65, 85, 0.08)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(51, 65, 85, 0.20)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = finalizeTexture(c, 7, 6, true);
  textureCache.set(key, tex);
  return tex;
}

export function getCorrugatedBumpTexture(repeatX = 18, repeatY = 2): THREE.CanvasTexture {
  const key = `corrugated-soft-${repeatX}-${repeatY}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  for (let i = 0; i < 6; i++) {
    const base = i / 6;
    grad.addColorStop(base, '#787878');
    grad.addColorStop(base + 0.055, '#E8E8E8');
    grad.addColorStop(base + 0.11, '#F5F5F5');
    grad.addColorStop(Math.min(1, base + 0.155), '#787878');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  const tex = finalizeTexture(c, repeatX, repeatY, false);
  textureCache.set(key, tex);
  return tex;
}

export function getHazardStripeTexture(repeatX = 6): THREE.CanvasTexture {
  const key = `hazard-pixar-${repeatX}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FBBF24';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#252B36';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 + 256, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeTexture(c, repeatX, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getBadgeTexture(code: string, accentHex: string): THREE.CanvasTexture {
  const key = `badge-pixar-${code}-${accentHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 144;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 320, 144);
  drawRoundedRect(ctx, 6, 6, 308, 132, 26);
  ctx.fillStyle = '#1E242E';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 68px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 160, 74);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getBayPadTexture(code: string, accentHex: string): THREE.CanvasTexture {
  const key = `baypad-pixar-${code}-${accentHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 320);

  drawRoundedRect(ctx, 18, 18, 476, 284, 34);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.08)';
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 14]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(code, 468, 282);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getHdStationPadTexture(code: string): THREE.CanvasTexture {
  const key = `hd-station-pad-${code}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 280;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 1024, 280);

  drawRoundedRect(ctx, 12, 12, 1000, 256, 26);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.07)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(52, 211, 153, 0.52)';
  ctx.lineWidth = 6;
  ctx.setLineDash([24, 14]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(code, 988, 250);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getBoxTagTexture(label: string, bgHex: string, fgHex = '#FFFFFF'): THREE.CanvasTexture {
  const key = `box-tag-${label}-${bgHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 256, 112);

  drawRoundedRect(ctx, 10, 10, 236, 92, 16);
  ctx.fillStyle = bgHex;
  ctx.fill();

  ctx.fillStyle = fgHex;
  ctx.font = '800 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 58);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getFloorDecalTexture(
  title: string,
  subtitle: string,
  bg: string,
  fg: string
): THREE.CanvasTexture {
  const key = `decal-pixar-${title}-${subtitle}-${bg}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 220;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 1024, 220);
  drawRoundedRect(ctx, 12, 12, 1000, 196, 36);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '700 50px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, subtitle ? 82 : 110);

  if (subtitle) {
    ctx.globalAlpha = 0.9;
    ctx.font = '600 31px Inter, sans-serif';
    ctx.fillText(subtitle, 512, 148);
    ctx.globalAlpha = 1;
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getSignTexture(
  line1: string,
  line2: string,
  bg: string,
  fg: string
): THREE.CanvasTexture {
  const key = `sign-pixar-${line1}-${line2}-${bg}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 192);
  drawRoundedRect(ctx, 8, 8, 496, 176, 26);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '700 40px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 256, line2 ? 70 : 96);

  if (line2) {
    ctx.font = '700 33px "JetBrains Mono", monospace';
    ctx.fillText(line2, 256, 132);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getFenceAreaLabelTexture(letter: string): THREE.CanvasTexture {
  const key = `fence-area-label-${letter}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 192);
  drawRoundedRect(ctx, 8, 8, 240, 176, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = '700 32px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AREA', 128, 56);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 88px "JetBrains Mono", monospace';
  ctx.fillText(letter, 128, 124);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getLightPoolTexture(): THREE.CanvasTexture {
  const key = 'light-pool';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 244, 214, 1)');
  g.addColorStop(0.35, 'rgba(255, 236, 190, 0.55)');
  g.addColorStop(0.7, 'rgba(255, 228, 170, 0.14)');
  g.addColorStop(1, 'rgba(255, 228, 170, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getHmiScreenTexture(accentHex: string): THREE.CanvasTexture {
  const key = `hmi-pixar-${accentHex}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0F1B2D';
  ctx.fillRect(0, 0, 256, 160);

  drawRoundedRect(ctx, 12, 12, 232, 24, 10);
  ctx.fillStyle = accentHex;
  ctx.fill();

  ctx.fillStyle = '#60A5FA';
  for (let i = 0; i < 6; i++) {
    const h = 28 + ((i * 23) % 58);
    drawRoundedRect(ctx, 20 + i * 36, 132 - h, 24, h, 8);
    ctx.fill();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getRlStationPadTexture(code: string): THREE.CanvasTexture {
  const key = `rl-station-pad-${code}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 768, 320);

  drawRoundedRect(ctx, 14, 14, 740, 292, 28);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.08)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(96, 165, 250, 0.58)';
  ctx.lineWidth = 7;
  ctx.setLineDash([26, 14]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(code, 728, 286);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getRlControlPanelTexture(): THREE.CanvasTexture {
  const key = 'rl-control-panel-pixar';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Dark bezel border + clean white-silver industrial control faceplate (matching photo)
  ctx.fillStyle = '#262E3A';
  ctx.fillRect(0, 0, 512, 384);

  drawRoundedRect(ctx, 16, 16, 480, 352, 24);
  ctx.fillStyle = '#F3F6FA';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  // Subtle top nameplate bar
  drawRoundedRect(ctx, 136, 32, 240, 26, 8);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THREAD ROLLING CTRL', 256, 46);

  // Iconic 4 x 3 colorful industrial push-button & indicator lamp grid
  const buttonGrid: string[][] = [
    ['#DC2626', '#16A34A', '#16A34A', '#0D9488'],
    ['#0EA5E9', '#16A34A', '#2563EB', '#16A34A'],
    ['#F59E0B', '#DC2626', '#EF4444', '#DC2626'],
  ];

  const colXs = [104, 205, 307, 408];
  const rowYs = [118, 208, 298];

  rowYs.forEach((cy, r) => {
    colXs.forEach((cx, col) => {
      // Dark metallic bezel ring
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fillStyle = '#334155';
      ctx.fill();

      // Chrome collar
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();

      // Colored button dome with soft specular highlight
      const color = buttonGrid[r][col];
      const grad = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 19);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.28, color);
      grad.addColorStop(1, color);
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Tiny label strip underneath button
      drawRoundedRect(ctx, cx - 22, cy + 31, 44, 10, 4);
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
    });
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getPolyboxSignTexture(label: string): THREE.CanvasTexture {
  const key = `polybox-sign-${label}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 152;
  const ctx = c.getContext('2d')!;

  // Royal-blue metal placard border + crisp white label face (matching factory photo)
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, 512, 152);

  drawRoundedRect(ctx, 14, 14, 484, 124, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 40px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 78);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getTrashBinLabelTexture(variant: 'b3' | 'recycle'): THREE.CanvasTexture {
  const key = `trash-bin-label-${variant}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 384, 384);

  if (variant === 'b3') {
    // Subtle circular arrow swoosh behind white B3 sticker (matching factory photo)
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(192, 166, 108, -Math.PI * 0.72, -Math.PI * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(192, 166, 108, Math.PI * 0.25, Math.PI * 0.72);
    ctx.stroke();

    // Crisp white rectangular sticker
    drawRoundedRect(ctx, 42, 76, 300, 178, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px "Inter", sans-serif';
    ctx.fillText('Bak sampah', 192, 118);

    ctx.font = '800 66px "Inter", sans-serif';
    ctx.fillText('B3', 192, 174);

    ctx.font = '600 17px "Inter", sans-serif';
    ctx.fillText('(Bahan Berbahaya dan Beracun)', 192, 224);
  } else {
    // Crisp white rectangular RECYCLE sticker
    drawRoundedRect(ctx, 42, 62, 300, 172, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px "Inter", sans-serif';
    ctx.fillText('Bak sampah', 192, 104);

    ctx.font = '800 46px "Inter", sans-serif';
    ctx.fillText('RECYCLE', 192, 156);

    ctx.font = '600 20px "Inter", sans-serif';
    ctx.fillText('(Daur ulang)', 192, 200);

    // Classic black tidy-man / bin pictogram below sticker (matching photo)
    ctx.fillStyle = '#111827';
    // Bin icon on left
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(116, 266);
    ctx.lineTo(126, 344);
    ctx.lineTo(176, 344);
    ctx.lineTo(186, 266);
    ctx.closePath();
    ctx.stroke();
    for (let lx = 134; lx <= 168; lx += 11) {
      ctx.beginPath();
      ctx.moveTo(lx, 272);
      ctx.lineTo(lx, 340);
      ctx.stroke();
    }
    // Person silhouette on right dropping waste
    ctx.beginPath();
    ctx.arc(236, 262, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(222, 280, 26, 40);
    ctx.beginPath();
    ctx.moveTo(224, 286);
    ctx.lineTo(194, 278);
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillRect(222, 320, 11, 30);
    ctx.fillRect(237, 320, 11, 30);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getAfterHeadingPadTexture(): THREE.CanvasTexture {
  const key = 'after-heading-floor-label';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 224);

  // Subtle floor zone tint inside the yellow perimeter border
  drawRoundedRect(ctx, 8, 8, 496, 208, 12);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.fill();

  // Subtle 3-slot bay divider lines matching the 3 box footprints
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.24)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(174, 18);
  ctx.lineTo(174, 206);
  ctx.moveTo(338, 18);
  ctx.lineTo(338, 206);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp industrial stencil label "AFTER HEADING" painted on the floor
  ctx.fillStyle = '#1E293B';
  ctx.font = '800 50px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AFTER HEADING', 256, 114);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getAfterRollingPadTexture(): THREE.CanvasTexture {
  const key = 'after-rolling-floor-label';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 224);

  // Subtle floor zone tint inside the yellow perimeter border
  drawRoundedRect(ctx, 8, 8, 496, 208, 12);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.fill();

  // Subtle 3-slot bay divider lines matching the 3 lengthwise (membujur) box footprints
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.24)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(174, 18);
  ctx.lineTo(174, 206);
  ctx.moveTo(338, 18);
  ctx.lineTo(338, 206);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp industrial stencil label "AFTER ROLLING" painted on the floor
  ctx.fillStyle = '#1E293B';
  ctx.font = '800 50px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AFTER ROLLING', 256, 114);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

export function getShadowBoardTexture(lineTitle: string): THREE.CanvasTexture {
  const key = `shadow-board-${lineTitle}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 540;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Crisp white outer board frame (matching photo)
  ctx.fillStyle = '#F3F6FA';
  ctx.fillRect(0, 0, W, H);

  // Inner subtle border line
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  // Top-left SHTS mini geometric badge & brand label
  ctx.strokeStyle = '#2563EB';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(42, 16);
  ctx.lineTo(56, 23);
  ctx.lineTo(56, 39);
  ctx.lineTo(42, 46);
  ctx.lineTo(28, 39);
  ctx.lineTo(28, 23);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHTS', 66, 32);

  // Center header title
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 25px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lineTitle, W * 0.52, 32);

  // Iconic bright steel-blue inner shadow field
  const bx = 22;
  const by = 58;
  const bw = W - 44;
  const bh = H - 80;
  const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
  grad.addColorStop(0, '#5596D8');
  grad.addColorStop(1, '#4B89CC');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, bh);

  // Top-row metric wrench size labels in crisp white (matching photo)
  const wrenchSizes = ['19', '17', '15', '14', '13', '26', '23', '19', '14', '1/2"', '1/4"'];
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  wrenchSizes.forEach((sz, idx) => {
    const x = 68 + idx * 54;
    ctx.fillText(sz, x, 80);
  });

  // Dark silhouette shadows painted directly behind every 3D mounted tool
  ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
  // Top-row wrench shadows
  const wrenchLens = [118, 96, 86, 80, 76, 108, 102, 92, 82, 74, 68];
  wrenchLens.forEach((len, idx) => {
    const x = 68 + idx * 54;
    drawRoundedRect(ctx, x - 6, 94, 12, len, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, 98, 11, 0, Math.PI * 2);
    ctx.arc(x, 94 + len, 11, 0, Math.PI * 2);
    ctx.fill();
  });
  // Top-right hex T-keys & Allen set shadows
  for (let i = 0; i < 6; i++) {
    const x = 682 + i * 44;
    drawRoundedRect(ctx, x - 14, 96, 28, 12, 4);
    ctx.fill();
    drawRoundedRect(ctx, x - 4, 104, 8, 66 - (i % 3) * 10, 3);
    ctx.fill();
  }

  // Middle row shadows: Torque wrench, Hacksaw, Hammers, Tape gun, Screwdrivers, Yellow clamps
  drawRoundedRect(ctx, 56, 244, 22, 212, 8); // Torque wrench
  ctx.fill();
  // Hacksaw D-frame shadow
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.56)';
  ctx.lineWidth = 18;
  ctx.strokeRect(126, 248, 76, 146);
  // Hammers
  drawRoundedRect(ctx, 250, 246, 56, 22, 6);
  ctx.fill();
  drawRoundedRect(ctx, 270, 260, 16, 128, 5);
  ctx.fill();
  drawRoundedRect(ctx, 336, 248, 52, 20, 6);
  ctx.fill();
  drawRoundedRect(ctx, 355, 260, 14, 122, 5);
  ctx.fill();
  // Screwdrivers
  for (let s = 0; s < 4; s++) {
    const sx = 508 + s * 36;
    drawRoundedRect(ctx, sx - 8, 246, 16, 48, 6);
    ctx.fill();
    drawRoundedRect(ctx, sx - 3, 290, 6, 82, 2);
    ctx.fill();
  }
  // Right-side yellow rigging & alignment tool shadows
  drawRoundedRect(ctx, 690, 220, 74, 48, 8);
  ctx.fill();
  drawRoundedRect(ctx, 814, 224, 52, 140, 10);
  ctx.fill();

  // Bottom row shadows: Pliers, Snips, Scraper, Horizontal Extension, Breaker & Pry Bar
  for (let p = 0; p < 5; p++) {
    const px = 116 + p * 54;
    drawRoundedRect(ctx, px - 14, 424, 28, 76, 8);
    ctx.fill();
  }
  drawRoundedRect(ctx, 414, 424, 34, 72, 6);
  ctx.fill();
  drawRoundedRect(ctx, 610, 350, 178, 12, 5); // Extension bar
  ctx.fill();
  drawRoundedRect(ctx, 608, 392, 184, 18, 6); // Breaker bar
  ctx.fill();
  drawRoundedRect(ctx, 600, 444, 204, 16, 6); // Red pry bar
  ctx.fill();

  // Subtle corner & top/bottom mounting screw dots on white perimeter
  ctx.fillStyle = '#94A3B8';
  for (const mx of [18, W * 0.34, W * 0.66, W - 18]) {
    ctx.beginPath();
    ctx.arc(mx, 14, 4, 0, Math.PI * 2);
    ctx.arc(mx, H - 11, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Photorealistic wrapped Grade 35K wire rod coil texture mapped to LatheGeometry
 * where v = 0/1 is the inner bore bottom and v = 0.5 is dead-center along the outer equator.
 * Features white crepe stretch-wrap pleats, warm kraft-brown equatorial packing tape belt,
 * and crisp industrial white+red "35K" shipping tag stickers right on the outer tape band.
 */
export function getWrappedCoil35kTexture(): THREE.CanvasTexture {
  const key = 'wrapped-coil-35k-kraft';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // 1. Off-white crepe paper / woven stretch-wrap base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0.0, '#c8c7c1');
  baseGrad.addColorStop(0.18, '#e8e7e2');
  baseGrad.addColorStop(0.36, '#f4f3ef');
  baseGrad.addColorStop(0.5, '#f0efea');
  baseGrad.addColorStop(0.64, '#f3f2ee');
  baseGrad.addColorStop(0.82, '#e4e3de');
  baseGrad.addColorStop(1.0, '#c4c3bd');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Tight radial wrapping pleats & overlapping paper seams around the circumference
  for (let i = 0; i < 160; i++) {
    const x = (i / 160) * W;
    const hVal = Math.sin(i * 19.37 + 3.1) * 43758.5453;
    const f = hVal - Math.floor(hVal);
    const tilt = (f - 0.5) * 16;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(130, 128, 120, 0.22)' : 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + tilt, H);
    ctx.stroke();
  }

  // Subtle horizontal stretch-film overlap bands on upper & lower shoulders
  ctx.strokeStyle = 'rgba(148, 146, 138, 0.18)';
  ctx.lineWidth = 2;
  for (const hy of [0.22 * H, 0.3 * H, 0.7 * H, 0.78 * H]) {
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(W, hy);
    ctx.stroke();
  }

  // 3. Warm kraft-brown packing tape belt hugging the outer equator (v = 0.40 .. 0.60)
  const tapeTop = Math.round(H * 0.40);
  const tapeH = Math.round(H * 0.20);
  const tapeGrad = ctx.createLinearGradient(0, tapeTop, 0, tapeTop + tapeH);
  tapeGrad.addColorStop(0.0, '#b58359');
  tapeGrad.addColorStop(0.15, '#c9986d');
  tapeGrad.addColorStop(0.5, '#cf9f74');
  tapeGrad.addColorStop(0.85, '#c49166');
  tapeGrad.addColorStop(1.0, '#aa7951');
  ctx.fillStyle = tapeGrad;
  ctx.fillRect(0, tapeTop, W, tapeH);

  ctx.fillStyle = 'rgba(71, 46, 26, 0.24)';
  ctx.fillRect(0, tapeTop - 2, W, 3);
  ctx.fillRect(0, tapeTop + tapeH - 1, W, 3);

  for (let t = 0; t < 24; t++) {
    const tx = (t / 24) * W;
    ctx.strokeStyle = t % 6 === 0 ? 'rgba(92, 60, 34, 0.22)' : 'rgba(255, 238, 214, 0.12)';
    ctx.lineWidth = t % 6 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, tapeTop);
    ctx.lineTo(tx, tapeTop + tapeH);
    ctx.stroke();
  }

  // 4. Crisp white & red industrial shipping label stickers ("35K") on the outer equatorial tape band
  for (const lx of [W * 0.24, W * 0.74]) {
    const lw = 86;
    const lh = tapeH + 8;
    const ly = tapeTop - 4;

    ctx.fillStyle = 'rgba(30, 24, 18, 0.22)';
    ctx.fillRect(lx - lw / 2 + 2, ly + 2, lw, lh);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(lx - lw / 2, ly, lw * 0.62, lh);

    // Mini QR square & fine spec lines on white ticket
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(lx - lw / 2 + 7, ly + 10, 14, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(lx - lw / 2 + 10, ly + 13, 8, 8);
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx - lw / 2 + 11, ly + 14, 6, 6);

    ctx.fillStyle = '#475569';
    for (let r = 0; r < 6; r++) {
      ctx.fillRect(lx - lw / 2 + 7, ly + 32 + r * 11, r % 2 === 0 ? 38 : 28, 3);
    }

    // Crimson-red identification stripe (neutral, no hardcoded grade label)
    ctx.fillStyle = '#C81E2B';
    ctx.fillRect(lx - lw / 2 + lw * 0.62, ly, lw * 0.38, lh);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let b = 0; b < 5; b++) {
      ctx.fillRect(lx - lw / 2 + lw * 0.62 + 8, ly + 18 + b * 16, 17, b % 2 === 0 ? 7 : 4);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Clean vector industrial safety & 5S wall posters (zero watermarks) matching the bold
 * yellow/black rounded industrial placard aesthetic provided by the user.
 */
export function getWallPosterTexture(variant: 'safetyFirst' | 'fiveS' | 'ppe'): THREE.CanvasTexture {
  const key = `wall-poster-${variant}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 768;
  const H = 544;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  if (variant === 'safetyFirst') {
    // Exact clean vector recreation of "SAFETY FIRST ALWAYS" poster (no watermark)
    // Outer white rounded frame
    drawRoundedRect(ctx, 0, 0, W, H, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Split inner rounded graphic: left half black, right half safety yellow
    ctx.save();
    drawRoundedRect(ctx, 16, 16, W - 32, H - 32, 30);
    ctx.clip();

    ctx.fillStyle = '#0B0F14';
    ctx.fillRect(0, 0, W * 0.52, H);

    ctx.fillStyle = '#FACC15';
    ctx.fillRect(W * 0.52, 0, W * 0.48, H);

    // Top & bottom diagonal black hazard stripes on right yellow half
    const drawHazardBand = (y: number, h: number) => {
      ctx.fillStyle = '#0B0F14';
      for (let hx = W * 0.52 - 48; hx < W + 48; hx += 46) {
        ctx.beginPath();
        ctx.moveTo(hx, y + h);
        ctx.lineTo(hx + 22, y + h);
        ctx.lineTo(hx + 44, y);
        ctx.lineTo(hx + 22, y);
        ctx.closePath();
        ctx.fill();
      }
    };
    drawHazardBand(36, 48);
    drawHazardBand(H - 84, 48);

    ctx.restore();

    // Crisp matching split outer border stroke
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W * 0.52, H);
    ctx.clip();
    drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 36);
    ctx.strokeStyle = '#0B0F14';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(W * 0.52, 0, W * 0.48, H);
    ctx.clip();
    drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 36);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.restore();

    // Left Half: Green Safety Cross inside white ring
    const cx = W * 0.285;
    const cy = H * 0.635;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fillStyle = '#15803D';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fillStyle = '#16A34A';
    ctx.fill();

    // Crisp white cross
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 22, cy - 56, 44, 112);
    ctx.fillRect(cx - 56, cy - 22, 112, 44);

    // Yellow Industrial Safety Hard Hat perched over the cross badge
    ctx.save();
    // Inner dark grey ratchet strap peeking beneath brim
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(cx + 35, cy - 66);
    ctx.lineTo(cx + 122, cy - 58);
    ctx.lineTo(cx + 114, cy - 36);
    ctx.lineTo(cx + 52, cy - 42);
    ctx.closePath();
    ctx.fill();

    // Hard hat dome
    const hatGrad = ctx.createLinearGradient(cx - 100, cy - 210, cx + 100, cy - 55);
    hatGrad.addColorStop(0, '#FDE047');
    hatGrad.addColorStop(0.55, '#FACC15');
    hatGrad.addColorStop(1, '#EAB308');
    ctx.fillStyle = hatGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 128, cy - 82);
    ctx.bezierCurveTo(cx - 126, cy - 208, cx + 110, cy - 210, cx + 132, cy - 80);
    ctx.closePath();
    ctx.fill();

    // Top central stiffening crest ridge
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy - 186);
    ctx.quadraticCurveTo(cx + 12, cy - 218, cx + 68, cy - 168);
    ctx.lineTo(cx + 52, cy - 156);
    ctx.quadraticCurveTo(cx + 6, cy - 190, cx - 44, cy - 170);
    ctx.closePath();
    ctx.fill();

    // Highlight sheen on dome
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx - 28, cy - 135, 62, 34, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Forward visor brim
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(cx - 128, cy - 86);
    ctx.lineTo(cx - 188, cy - 56);
    ctx.quadraticCurveTo(cx - 180, cy - 42, cx - 104, cy - 54);
    ctx.lineTo(cx + 138, cy - 68);
    ctx.quadraticCurveTo(cx + 148, cy - 78, cx + 132, cy - 88);
    ctx.closePath();
    ctx.fill();

    // Lower rim shadow line
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 180, cy - 50);
    ctx.quadraticCurveTo(cx - 80, cy - 52, cx + 136, cy - 74);
    ctx.stroke();

    // Small ear-muff attachment slot rectangles on hat band
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - 32, cy - 104, 24, 20);
    ctx.strokeRect(cx + 42, cy - 102, 24, 20);
    ctx.restore();

    // Right Half: Bold stacked "SAFETY / FIRST / ALWAYS"
    ctx.fillStyle = '#0B0F14';
    ctx.font = '900 72px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tx = W * 0.545;
    ctx.fillText('SAFETY', tx, H * 0.37);
    ctx.fillText('FIRST', tx, H * 0.51);
    ctx.fillText('ALWAYS', tx, H * 0.65);
  } else if (variant === 'fiveS') {
    // Clean vector recreation of the uploaded "Terapkan 5R di tempat kerja" poster
    // (no unrelated agency logos or background virus watermarks)
    drawRoundedRect(ctx, 0, 0, W, H, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, 14, 14, W - 28, H - 28, 30);
    ctx.clip();

    // Warm cream background matching the uploaded 5R poster
    ctx.fillStyle = '#FAF3D3';
    ctx.fillRect(0, 0, W, H);

    // --- LEFT COLUMN: "Terapkan" magenta pill + Red "5R di tempat kerja" + Green banner + Open Hand ---
    // Magenta pill "Terapkan"
    drawRoundedRect(ctx, 42, 42, 168, 48, 24);
    ctx.fillStyle = '#E6007E';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 30px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Terapkan', 126, 67);

    // Green speech banner "agar SEHAT, SELAMAT dan PRODUKTIF"
    drawRoundedRect(ctx, 206, 78, 198, 96, 26);
    ctx.fillStyle = '#38A83B';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('agar SEHAT,', 224, 102);
    ctx.fillText('SELAMAT dan', 224, 128);
    ctx.fillText('PRODUKTIF', 224, 154);

    // Big red badge "5R di tempat kerja"
    drawRoundedRect(ctx, 30, 92, 192, 150, 32);
    ctx.fillStyle = '#DC141C';
    ctx.fill();
    ctx.fillStyle = '#FAF3D3';
    ctx.textAlign = 'center';
    ctx.font = '900 126px "Inter", sans-serif';
    ctx.fillText('5', 86, 174);
    ctx.font = '900 66px "Inter", sans-serif';
    ctx.fillText('R', 166, 140);
    ctx.font = '700 20px "Inter", sans-serif';
    ctx.fillText('di tempat', 166, 190);
    ctx.fillText('kerja', 166, 213);

    // Bold-outlined stylized open 5-finger hand with white "5R" on palm
    ctx.save();
    ctx.translate(226, 396);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#F7C9B0';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Palm base
    ctx.beginPath();
    ctx.ellipse(0, 20, 74, 68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5 spread rounded fingers (thumb left -> pinky right)
    const fingers = [
      { x: -72, y: -6, w: 30, h: 78, rot: -0.95 },
      { x: -46, y: -58, w: 28, h: 98, rot: -0.32 },
      { x: -8, y: -76, w: 29, h: 112, rot: -0.02 },
      { x: 30, y: -66, w: 27, h: 100, rot: 0.25 },
      { x: 64, y: -38, w: 24, h: 80, rot: 0.52 },
    ];
    for (const fg of fingers) {
      ctx.save();
      ctx.translate(fg.x, fg.y);
      ctx.rotate(fg.rot);
      ctx.beginPath();
      ctx.roundRect(-fg.w / 2, -fg.h / 2, fg.w, fg.h, fg.w / 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Re-fill inner palm seamlessly over finger base outlines
    ctx.beginPath();
    ctx.ellipse(0, 20, 68, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark crease lines + bold white "5R" stamped inside palm
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 74px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('5R', 2, 22);
    ctx.restore();

    // --- RIGHT COLUMN: 5 Colored Rounded Pill Cards (1..5 RINGKAS, RAPI, RESIK, RAWAT, RAJIN) ---
    const pills = [
      { num: '1', title: 'RINGKAS', desc1: 'Pilah dan pisahkan', desc2: 'barang yang tidak perlu', bg: '#C81E2B', fg: '#FFFFFF', numCol: '#FFFFFF' },
      { num: '2', title: 'RAPI', desc1: 'Lakukan penataan', desc2: 'di tempat kerja', bg: '#0E9F9A', fg: '#FFFFFF', numCol: '#FFFFFF' },
      { num: '3', title: 'RESIK', desc1: 'Jaga kebersihan', desc2: 'di tempat kerja', bg: '#FBBF24', fg: '#0F172A', numCol: '#0F172A' },
      { num: '4', title: 'RAWAT', desc1: 'Pelihara kondisi ringkas,', desc2: 'rapi, resik di tempat kerja', bg: '#1DA1E2', fg: '#FFFFFF', numCol: '#FFFFFF' },
      { num: '5', title: 'RAJIN', desc1: 'Biasakan ringkas, rapi,', desc2: 'resik di tempat kerja', bg: '#6B2D8B', fg: '#FFFFFF', numCol: '#FFFFFF' },
    ];

    const px = 428;
    const pw = 310;
    const ph = 78;
    pills.forEach((p, idx) => {
      const py = 54 + idx * 90;
      drawRoundedRect(ctx, px, py, pw, ph, 18);
      ctx.fillStyle = p.bg;
      ctx.fill();

      // Thin large numeral on left matching photo
      ctx.fillStyle = p.numCol;
      ctx.font = '300 54px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.num, px + 34, py + ph / 2 + 2);

      // Bold title + 2-line description
      ctx.textAlign = 'left';
      ctx.fillStyle = p.fg;
      ctx.font = '800 26px "Inter", sans-serif';
      ctx.fillText(p.title, px + 66, py + 24);
      ctx.font = '500 15.5px "Inter", sans-serif';
      ctx.fillText(p.desc1, px + 66, py + 47);
      ctx.fillText(p.desc2, px + 66, py + 64);
    });

    ctx.restore();

    drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 36);
    ctx.strokeStyle = '#DC141C';
    ctx.lineWidth = 8;
    ctx.stroke();
  } else {
    // Cohesive K3 / Wajib APD (Personal Protective Equipment) poster matching Safety First palette
    drawRoundedRect(ctx, 0, 0, W, H, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, 16, 16, W - 32, H - 32, 30);
    ctx.clip();

    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 0, W, H);

    // Top dark hazard banner
    ctx.fillStyle = '#0B0F14';
    ctx.fillRect(0, 0, W, 118);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 46px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WAJIB GUNAKAN APD', W / 2, 64);

    // 4 bold blue K3 mandatory circular badges
    const items = [
      { label: 'HELM SAFETY', cx: 120 },
      { label: 'KACAMATA', cx: 296 },
      { label: 'SEPATU K3', cx: 472 },
      { label: 'SARUNG TANGAN', cx: 648 },
    ];
    const badgeY = 278;

    items.forEach((it, idx) => {
      ctx.beginPath();
      ctx.arc(it.cx, badgeY, 72, 0, Math.PI * 2);
      ctx.fillStyle = '#1D4ED8';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      // Simple crisp white vector pictogram per PPE item
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      if (idx === 0) {
        // Hard hat
        ctx.beginPath();
        ctx.arc(it.cx, badgeY + 12, 36, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(it.cx - 46, badgeY + 10, 92, 10);
      } else if (idx === 1) {
        // Safety glasses
        ctx.lineWidth = 7;
        ctx.strokeRect(it.cx - 38, badgeY - 14, 32, 26);
        ctx.strokeRect(it.cx + 6, badgeY - 14, 32, 26);
        ctx.beginPath();
        ctx.moveTo(it.cx - 6, badgeY - 2);
        ctx.lineTo(it.cx + 6, badgeY - 2);
        ctx.stroke();
      } else if (idx === 2) {
        // Safety boot
        ctx.beginPath();
        ctx.moveTo(it.cx - 24, badgeY - 30);
        ctx.lineTo(it.cx + 4, badgeY - 30);
        ctx.lineTo(it.cx + 6, badgeY + 2);
        ctx.lineTo(it.cx + 38, badgeY + 8);
        ctx.lineTo(it.cx + 38, badgeY + 28);
        ctx.lineTo(it.cx - 24, badgeY + 28);
        ctx.closePath();
        ctx.fill();
      } else {
        // Gloves
        ctx.beginPath();
        ctx.roundRect(it.cx - 24, badgeY - 6, 48, 38, 10);
        ctx.fill();
        for (const fx of [-18, -6, 6, 18]) {
          ctx.beginPath();
          ctx.roundRect(it.cx + fx - 5, badgeY - 34, 10, 32, 5);
          ctx.fill();
        }
      }

      // Bold black caption pill underneath
      drawRoundedRect(ctx, it.cx - 76, badgeY + 90, 152, 42, 10);
      ctx.fillStyle = '#0B0F14';
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.font = '800 17px "Inter", sans-serif';
      ctx.fillText(it.label, it.cx, badgeY + 111);
    });

    // Bottom dark footer stripe
    ctx.fillStyle = '#0B0F14';
    ctx.fillRect(0, H - 72, W, 72);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px "Inter", sans-serif';
    ctx.fillText('ZERO ACCIDENT • UTAMAKAN KESELAMATAN KERJA', W / 2, H - 35);

    ctx.restore();

    drawRoundedRect(ctx, 8, 8, W - 16, H - 16, 36);
    ctx.strokeStyle = '#0B0F14';
    ctx.lineWidth = 10;
    ctx.stroke();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Blue corrugated PP backboard ("impraboard") texture for each machine's Kaizen/5S workstation desk:
 * - Subtle horizontal PP fluting ribs
 * - Top-left yellow "KANBAN" tape label
 * - Lower-right upper "PIC" label + 2 operator ID portrait cards (GRUP A & GRUP B)
 * - Lower-right lower "LABEL WIRE" label + laminated wire tag card inside clear sleeve
 */
export function getWorkstationBackboardTexture(): THREE.CanvasTexture {
  const key = 'ws-backboard-blue-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 768;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal industrial blue impraboard base
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#2563c9');
  grad.addColorStop(0.5, '#1e54b3');
  grad.addColorStop(1, '#184699');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Fine horizontal corrugated PP fluting lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
  ctx.lineWidth = 1.5;
  for (let y = 4; y < H; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(10, 25, 64, 0.16)';
  for (let y = 7; y < H; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Horizontal & vertical white divider tape separating lower PIC / LABEL WIRE zone from top Kanban section
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.fillRect(0, 388, W, 3);
  ctx.fillRect(284, 388, 3, H - 388);
  ctx.fillRect(284, 578, W - 284, 3);

  // Helper: small yellow label sticker
  const drawTapeLabel = (x: number, y: number, w: number, h: number, label: string) => {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#111827';
    ctx.font = '800 15px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  };

  // Top-left KANBAN label (pocket mesh sits directly below this in 3D)
  drawTapeLabel(48, 178, 96, 24, 'KANBAN');

  // Subtle corner mounting screws
  ctx.fillStyle = '#cbd5e1';
  for (const [sx, sy] of [
    [16, 16],
    [W - 16, 16],
    [16, 376],
    [W - 16, 376],
    [W - 16, H - 16],
    [16, H - 16],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right-middle: PIC section with 2 operator ID photo cards
  drawTapeLabel(360, 404, 72, 22, 'PIC');

  const drawPicCard = (cx: number, y: number, groupLabel: string, hairColor: string) => {
    const cw = 82;
    const ch = 122;
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, cx - cw / 2, y, cw, ch, 5);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Red-blue portrait backdrop inside card
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(cx - cw / 2 + 6, y + 6, cw - 12, 80);

    // Operator uniform shoulders (blue polo)
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.ellipse(cx, y + 86, 26, 22, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Face & hair
    ctx.fillStyle = '#eab68a';
    ctx.beginPath();
    ctx.arc(cx, y + 42, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(cx, y + 36, 16, Math.PI, Math.PI * 2);
    ctx.fill();

    // Name lines & group bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 26, y + 95, 52, 5);
    ctx.fillStyle = '#64748b';
    ctx.font = '700 10px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(groupLabel, cx, y + 111);
  };

  drawPicCard(348, 438, 'GRUP A', '#1f2937');
  drawPicCard(446, 438, 'GRUP B', '#292524');

  // Right-bottom: LABEL WIRE section with clear sleeve + coil specification tag card
  drawTapeLabel(334, 594, 128, 22, 'LABEL WIRE');
  // Clear pocket backing
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(326, 626, 144, 114);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(326, 626, 144, 114);

  // White & green laminated wire coil tag card inside sleeve
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(344, 636, 108, 92);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(344, 636, 108, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 11px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WIRE TAG', 398, 645);
  ctx.fillStyle = '#334155';
  ctx.fillRect(354, 666, 88, 5);
  ctx.fillRect(354, 678, 62, 4);
  ctx.fillRect(354, 690, 74, 4);
  // Small barcode bars
  ctx.fillStyle = '#0f172a';
  for (let b = 0; b < 14; b++) {
    ctx.fillRect(356 + b * 6, 703, b % 3 === 0 ? 3.5 : 1.8, 16);
  }

  // Outer subtle border frame
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Vertical portrait Operator Log / MES tablet UI displayed inside the silver frame on the left half of the desk backboard.
 */
export function getWorkstationMonitorTexture(): THREE.CanvasTexture {
  const key = 'ws-monitor-mes-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Clean light MES application screen
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);

  // Top app header bar
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '700 13px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPERATOR LOG SHEET', 14, 19);

  // Sub-header card
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 12, 50, 178, 86, 8);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Blue primary action button inside card
  ctx.fillStyle = '#2563eb';
  drawRoundedRect(ctx, 24, 96, 88, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('INPUT DATA', 68, 109);

  // Form lines inside top card
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(24, 66, 118, 6);
  ctx.fillRect(24, 79, 86, 5);

  // Main table/log panel
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 12, 148, 178, 282, 8);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Table row entries
  for (let r = 0; r < 11; r++) {
    const ry = 166 + r * 23;
    ctx.fillStyle = r % 2 === 0 ? '#f8fafc' : '#ffffff';
    ctx.fillRect(18, ry - 8, 166, 20);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(24, ry, 58, 4);
    ctx.fillStyle = r === 2 || r === 6 ? '#22c55e' : '#94a3b8';
    ctx.fillRect(148, ry - 2, 26, 8);
  }

  // Right-side yellow/amber status buttons column (matching operator tablet photo)
  for (let b = 0; b < 9; b++) {
    const by = 60 + b * 40;
    ctx.fillStyle = b === 0 ? '#22c55e' : '#eab308';
    drawRoundedRect(ctx, 202, by, 42, 26, 5);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(210, by + 11, 26, 4);
  }

  // Subtle diagonal glass glare
  const glare = ctx.createLinearGradient(0, 0, W, H * 0.7);
  glare.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  glare.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
  glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glare;
  ctx.fillRect(0, 0, W, H);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Middle-shelf front identification plate: white rectangle with yellow safety border "ATK, ALAT BANTU, DLL".
 */
export function getWorkstationAtkSignTexture(): THREE.CanvasTexture {
  const key = 'ws-atk-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 38px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ATK, ALAT BANTU, DLL', W / 2, H / 2 + 2);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Top desk mat texture with dark base, left zebra black-white sample gauge strip, and white/green checksheets.
 */
export function getWorkstationChecksheetTexture(): THREE.CanvasTexture {
  const key = 'ws-checksheet-mat-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Dark slate worktop surface
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, W, H);

  // Left-side black/white striped bolt sample ruler chart under monitor
  ctx.fillStyle = '#111827';
  ctx.fillRect(18, 22, 232, 336);
  for (let i = 0; i < 12; i++) {
    const sy = 44 + i * 25;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(28, sy, 98, 12);
    ctx.fillRect(142, sy, 98, 12);
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAMPLE', 134, 34);

  // Light green checksheet pad (right-front)
  ctx.save();
  ctx.translate(382, 240);
  ctx.rotate(0.05);
  ctx.fillStyle = '#bbf7d0';
  ctx.fillRect(-108, -76, 216, 152);
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-98, -66, 196, 132);
  for (let r = 0; r < 6; r++) {
    ctx.beginPath();
    ctx.moveTo(-98, -42 + r * 20);
    ctx.lineTo(98, -42 + r * 20);
    ctx.stroke();
  }
  ctx.restore();

  // Slightly skewed crisp white inspection log sheet overlapping left-center
  ctx.save();
  ctx.translate(282, 218);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-102, -78, 204, 156);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-102, -78, 204, 156);
  ctx.fillStyle = '#64748b';
  for (let r = 0; r < 8; r++) {
    ctx.fillRect(-88, -62 + r * 17, 176, 2.5);
  }
  ctx.restore();

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * High-resolution FMDS / Mieruka Board texture matching the uploaded reference diagram:
 * - Solid cobalt blue panel with underlined "Dept / Line :" header + centered white "Mieruka board" placard
 * - 6 columns: Safety | Quality | Cost | Delivery | Morale | Env
 * - 4 rows of white KPI cards including the Safety Calendar cross grid, exact labels, and clean typography
 */
export function getFmdsBoardTexture(deptLine: string): THREE.CanvasTexture {
  const key = `fmds-mieruka-board-${deptLine}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1600;
  const H = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // 1. Industrial royal-blue board face
  ctx.fillStyle = '#006DB7';
  ctx.fillRect(0, 0, W, H);

  // Subtle top-to-bottom lighting gradient so the board reads naturally in 3D
  const sheen = ctx.createLinearGradient(0, 0, 0, H);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Outer crisp dark border
  ctx.strokeStyle = '#0B3A5E';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // 2. Top-left underlined "Dept / Line :" + dynamic line name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 32px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const deptLabel = 'Dept / Line :';
  ctx.fillText(deptLabel, 42, 62);
  const deptMetrics = ctx.measureText(deptLabel);
  ctx.fillRect(42, 68, deptMetrics.width, 3);
  if (deptLine) {
    ctx.font = '700 30px "Inter", "Segoe UI", sans-serif';
    ctx.fillStyle = '#E0F2FE';
    ctx.fillText(deptLine, 54 + deptMetrics.width, 62);
  }

  // 3. Centered white title placard "Mieruka board" (without spellcheck squiggly)
  const titleW = 300;
  const titleH = 56;
  const titleX = (W - titleW) / 2;
  const titleY = 18;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(titleX, titleY, titleW, titleH);
  ctx.restore();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(titleX, titleY, titleW, titleH);
  ctx.fillStyle = '#111827';
  ctx.font = '700 32px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Mieruka board', W / 2, titleY + titleH / 2 + 2);

  // 4. Column headers (6 columns)
  const COLS = ['Safety', 'Quality', 'Cost', 'Delivery', 'Morale', 'Env'];
  const padX = 28;
  const colGap = 24;
  const rowGap = 22;
  const gridTop = 128;
  const gridBot = H - 30;
  const cardW = (W - padX * 2 - colGap * (COLS.length - 1)) / COLS.length;
  const cardH = (gridBot - gridTop - rowGap * 3) / 4;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 32px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  COLS.forEach((colName, ci) => {
    const cx = padX + ci * (cardW + colGap) + cardW / 2;
    ctx.fillText(colName, cx, 102);
  });

  // Helper to draw a crisp Safety Calendar cross-grid inside Row 0, Col 0
  const drawSafetyCalendar = (x: number, y: number, w: number, h: number) => {
    // Mini title
    ctx.fillStyle = '#111827';
    ctx.font = '700 10px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Safety Calendar', x + w * 0.36, y + 12);

    // Month / Target mini boxes on top-right
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + w * 0.56, y + 18, w * 0.38, 22);
    ctx.strokeRect(x + w * 0.56, y + 44, w * 0.38, 32);
    ctx.fillStyle = '#334155';
    ctx.font = '700 9px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Month :', x + w * 0.58, y + 29);
    ctx.fillText('Target :', x + w * 0.58, y + 54);

    // Cross grid cell sizing
    const cs = 17;
    const gx0 = x + 18;
    const gy0 = y + 20;
    const drawCell = (col: number, row: number, fill: string, text?: string) => {
      const cx = gx0 + col * cs;
      const cy = gy0 + row * cs;
      ctx.fillStyle = fill;
      ctx.fillRect(cx, cy, cs, cs);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(cx, cy, cs, cs);
      if (text) {
        ctx.fillStyle = fill === '#FFFFFF' ? '#334155' : '#0F172A';
        ctx.font = '600 8px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, cx + cs / 2, cy + cs / 2 + 0.5);
      }
    };

    // Vertical top bar of cross (cols 2 & 3, rows 0..3)
    drawCell(2, 0, '#16A34A');
    drawCell(3, 0, '#FFFFFF', '31');
    drawCell(2, 1, '#16A34A');
    drawCell(3, 1, '#FFFFFF', '30');
    drawCell(2, 2, '#16A34A');
    drawCell(3, 2, '#FFFFFF', '29');
    drawCell(2, 3, '#16A34A');
    drawCell(3, 3, '#FFFFFF', '28');

    // Horizontal middle arms (rows 4..5, cols 0..6)
    const midTop = ['5', '6', '7', '27', '26', '25', '24'];
    const midBot = ['10', '11', '12', '20', '21', '22', '23'];
    for (let k = 0; k < 7; k++) {
      drawCell(k, 4, k === 2 ? '#FACC15' : '#FFFFFF', midTop[k]);
      drawCell(k, 5, k === 2 ? '#16A34A' : '#FFFFFF', midBot[k]);
    }

    // Vertical bottom bar of cross (cols 2 & 3, rows 6..8)
    drawCell(2, 6, '#DC2626');
    drawCell(3, 6, '#FFFFFF', '19');
    drawCell(2, 7, '#FFFFFF', '15');
    drawCell(3, 7, '#FFFFFF', '18');
    drawCell(2, 8, '#FFFFFF', '16');
    drawCell(3, 8, '#FFFFFF', '17');

    // Bottom-left color legend pills
    const leg = [
      { label: 'Safe day', color: '#16A34A', yOff: 0, textCol: '#FFFFFF' },
      { label: 'Near Miss', color: '#FACC15', yOff: 18, textCol: '#111827' },
      { label: 'Accident', color: '#DC2626', yOff: 36, textCol: '#FFFFFF' },
    ];
    leg.forEach((item) => {
      const ly = y + h - 54 + item.yOff;
      ctx.fillStyle = item.color;
      ctx.fillRect(x + 12, ly, 42, 13);
      ctx.fillStyle = item.textCol;
      ctx.font = '700 7.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, x + 33, ly + 6.5);
    });
  };

  // 5. Card contents matching the exact 4x6 layout of the uploaded Mieruka board image
  const CARD_TEXT: (string[] | null)[][] = [
    [null, ['Cust claim'], ['Scrap ratio'], ['Prod Ach'], ['QCC'], null],
    [['Safety', '0- Accident'], ['NG'], null, null, ['SS'], null],
    [null, null, null, null, null, null],
    [
      ['Kaizen'],
      ['NG Heading', 'Reduction'],
      ['Scrap', 'reduction'],
      ['O.R. Rolling', 'Improvement'],
      ['Kubota QCC', 'Contest'],
      null,
    ],
  ];

  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 6; col++) {
      const x = padX + col * (cardW + colGap);
      const y = gridTop + r * (cardH + rowGap);

      // Crisp white card + thin steel border
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      if (r === 0 && col === 0) {
        drawSafetyCalendar(x, y, cardW, cardH);
        continue;
      }

      const lines = CARD_TEXT[r][col];
      if (!lines) continue;

      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (lines.length === 1) {
        ctx.font = '600 28px "Inter", "Segoe UI", sans-serif';
        ctx.fillText(lines[0], x + cardW / 2, y + cardH / 2);
      } else {
        const isSmallSecond = r === 3 && col === 3;
        ctx.font = '600 27px "Inter", "Segoe UI", sans-serif';
        ctx.fillText(lines[0], x + cardW / 2, y + cardH / 2 - 19);
        ctx.font = isSmallSecond
          ? '500 21px "Inter", "Segoe UI", sans-serif'
          : '600 27px "Inter", "Segoe UI", sans-serif';
        ctx.fillText(lines[1], x + cardW / 2, y + cardH / 2 + 19);
      }
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/** Helper to draw the metallic hexagonal SHTS geometric emblem matching the Training Center signage photo */
function drawShtsHexEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  strokeScale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);

  const drawHex = (rad: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 2;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Outer metallic bevel hex
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, '#f1f5f9');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(1, '#94a3b8');
  drawHex(r);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4 * strokeScale;
  ctx.stroke();

  // Inner blue-navy outlined hexagon
  drawHex(r * 0.86);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 5 * strokeScale;
  ctx.stroke();

  // Stylized geometric S-H-T-S interlocking bars inside hexagon
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 6.5 * strokeScale;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  // Top "T" / crossbar
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, -r * 0.34);
  ctx.lineTo(r * 0.42, -r * 0.34);
  ctx.moveTo(0, -r * 0.34);
  ctx.lineTo(0, r * 0.56);
  // Horizontal "H" bridge
  ctx.moveTo(-r * 0.38, 0.04 * r);
  ctx.lineTo(r * 0.38, 0.04 * r);
  ctx.stroke();

  // Left & Right stylized S strokes
  ctx.lineWidth = 5.5 * strokeScale;
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.14);
  ctx.lineTo(-r * 0.58, -r * 0.14);
  ctx.lineTo(-r * 0.58, r * 0.26);
  ctx.lineTo(-r * 0.22, r * 0.42);
  ctx.moveTo(r * 0.24, -r * 0.14);
  ctx.lineTo(r * 0.58, -r * 0.14);
  ctx.lineTo(r * 0.58, r * 0.26);
  ctx.lineTo(r * 0.22, r * 0.42);
  ctx.stroke();

  ctx.restore();
}

/**
 * Overhead white/silver aluminum portal fascia directly above the Training Center glass sliding doors:
 * Left: "TRAINING CENTER / FUNDAMENTAL" | Center: Hexagonal SHTS emblem | Right: "Saga Wish Key"
 */
export function getTcPortalFasciaTexture(): THREE.CanvasTexture {
  const key = 'tc-portal-fascia-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1840;
  const H = 240;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Brushed silver-white aluminum background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#eef2f7');
  bg.addColorStop(0.5, '#f8fafc');
  bg.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal brushed sheen + crisp dark panel edge + panel seam lines
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.39, 10);
  ctx.lineTo(W * 0.39, H - 10);
  ctx.moveTo(W * 0.61, 10);
  ctx.lineTo(W * 0.61, H - 10);
  ctx.stroke();

  // LEFT: "TRAINING CENTER" + "FUNDAMENTAL" (bold industrial blue with dark shadow outline)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 66px "Inter", "Impact", sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('TRAINING CENTER', W * 0.21, H * 0.44);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText('TRAINING CENTER', W * 0.21, H * 0.44);

  ctx.font = '900 32px "Inter", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('FUNDAMENTAL', W * 0.275, H * 0.77);
  ctx.fillStyle = '#2563eb';
  ctx.fillText('FUNDAMENTAL', W * 0.275, H * 0.77);

  // CENTER: Iconic Hexagonal SHTS Emblem
  drawShtsHexEmblem(ctx, W * 0.5, H * 0.5, 92, 1.0);

  // RIGHT: Stylized script "Saga Wish Key" matching the photo
  ctx.font = 'italic 800 84px "Georgia", "Brush Script MT", serif';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('Saga Wish Key', W * 0.785, H * 0.53);
  const scriptGrad = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.8);
  scriptGrad.addColorStop(0, '#60a5fa');
  scriptGrad.addColorStop(0.5, '#2563eb');
  scriptGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = scriptGrad;
  ctx.fillText('Saga Wish Key', W * 0.785, H * 0.53);

  // Subtle corner mounting rivets
  ctx.fillStyle = '#94a3b8';
  for (const [rx, ry] of [
    [16, 16],
    [W - 16, 16],
    [16, H - 16],
    [W - 16, H - 16],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Large upper welcome banner mounted above the Training Center portal:
 * "Welcome To / PT SAGA HIKARI TEKNINDO SEJATI / TRAINING CENTER Saga Wish Key"
 */
export function getTcWelcomeBannerTexture(): THREE.CanvasTexture {
  const key = 'tc-welcome-banner-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1600;
  const H = 520;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Soft silvery-white vinyl banner backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#e5e7eb');
  bg.addColorStop(0.5, '#f8fafc');
  bg.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Decorative geometric pastel diagonal ribbons in corners (purple / blue / teal) matching photo
  ctx.save();
  // Bottom-left deep blue triangle accent
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.45);
  ctx.lineTo(W * 0.16, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.35)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(W * 0.04, H * 0.18);
  ctx.lineTo(W * 0.18, H * 0.02);
  ctx.lineTo(W * 0.28, H * 0.42);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(20, 184, 166, 0.32)';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(W * 0.82, H * 0.18);
  ctx.lineTo(W * 0.96, H * 0.44);
  ctx.lineTo(W * 0.85, H * 0.96);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(192, 132, 252, 0.38)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(W * 0.78, H * 0.88);
  ctx.lineTo(W * 0.98, H * 0.52);
  ctx.stroke();

  // Faint background honeycomb / industrial fastener watermark circles
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.12)';
  ctx.lineWidth = 3;
  for (const [wx, wy, wr] of [
    [W * 0.38, H * 0.5, 95],
    [W * 0.64, H * 0.42, 82],
    [W * 0.72, H * 0.7, 70],
  ]) {
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Top-left mini SHTS hexagon emblem
  drawShtsHexEmblem(ctx, 74, 72, 42, 0.55);

  // Top-right colorful 5-dot Kaizen / Wish Key ring emblem
  ctx.save();
  ctx.translate(W - 76, 72);
  const dotColors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];
  dotColors.forEach((col, i) => {
    const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 26, Math.sin(ang) * 26, 9, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Line 1: Cursive "Welcome To"
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = 'italic 700 84px "Georgia", "Brush Script MT", serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('Welcome To', W / 2, 108);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('Welcome To', W / 2, 108);

  // Line 2: "PT SAGA HIKARI TEKNINDO SEJATI"
  ctx.font = '900 72px "Inter", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText('PT SAGA HIKARI TEKNINDO SEJATI', W / 2, 248);
  ctx.fillStyle = '#2b4c8c';
  ctx.fillText('PT SAGA HIKARI TEKNINDO SEJATI', W / 2, 248);

  // Line 3: "TRAINING CENTER" + cursive "Saga Wish Key"
  ctx.font = '900 62px "Inter", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0f172a';
  ctx.textAlign = 'right';
  ctx.strokeText('TRAINING CENTER', W * 0.52, 392);
  ctx.fillStyle = '#2563eb';
  ctx.fillText('TRAINING CENTER', W * 0.52, 392);

  ctx.font = 'italic 800 80px "Georgia", "Brush Script MT", serif';
  ctx.lineWidth = 10;
  ctx.textAlign = 'left';
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('Saga Wish Key', W * 0.55, 390);
  const swGrad = ctx.createLinearGradient(0, 340, 0, 440);
  swGrad.addColorStop(0, '#60a5fa');
  swGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = swGrad;
  ctx.fillText('Saga Wish Key', W * 0.55, 390);

  // Banner corner grommet eyelets
  ctx.fillStyle = '#475569';
  for (const [gx, gy] of [
    [22, 22],
    [W - 22, 22],
    [22, H - 22],
    [W - 22, H - 22],
  ]) {
    ctx.beginPath();
    ctx.arc(gx, gy, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Small pillar posters mounted on the forest-green Training Center portal columns:
 * - Left pillar: Blue "SHARE IDEA" poster with QR code & lightbulb icon
 * - Right pillar: Amber/Orange "SHARE COMMENT" poster with QR code & chat icon
 */
export function getTcPillarPosterTexture(variant: 'idea' | 'comment'): THREE.CanvasTexture {
  const key = `tc-pillar-poster-${variant}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 340;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const isIdea = variant === 'idea';

  // Crisp white border frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Colored top block
  ctx.fillStyle = isIdea ? '#1d4ed8' : '#f59e0b';
  ctx.fillRect(10, 10, W - 20, H * 0.56);

  // Soft tinted lower block
  ctx.fillStyle = isIdea ? '#eff6ff' : '#fffbeb';
  ctx.fillRect(10, H * 0.56 + 10, W - 20, H * 0.44 - 20);

  // Title text
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHARE', W / 2, 62);
  ctx.font = isIdea ? '900 36px "Inter", sans-serif' : '900 28px "Inter", sans-serif';
  ctx.fillText(isIdea ? 'IDEA' : 'COMMENT', W / 2, 104);

  // White QR code square centered at middle seam
  const qrSize = 86;
  const qrX = (W - qrSize) / 2;
  const qrY = 148;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);

  // Crisp deterministic QR pattern
  const cell = 7;
  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < 11; r++) {
    for (let col = 0; col < 11; col++) {
      const corner =
        (r < 3 && col < 3) || (r < 3 && col > 7) || (r > 7 && col < 3);
      const hash = ((r * 13 + col * 7 + (isIdea ? 3 : 11)) % 3) === 0;
      if (corner || hash) {
        ctx.fillRect(qrX + 4 + col * cell, qrY + 4 + r * cell, cell - 1, cell - 1);
      }
    }
  }

  // Bottom callout caption
  ctx.fillStyle = isIdea ? '#1e3a8a' : '#92400e';
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillText(isIdea ? 'SCAN FOR IDEA' : 'SCAN COMMENT', W / 2, 282);
  ctx.fillStyle = '#64748b';
  ctx.font = '700 13px "Inter", sans-serif';
  ctx.fillText('TRAINING CENTER SHTS', W / 2, 308);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Blue acrylic "CLASS ROOM" nameplate mounted above the Classroom sliding door.
 */
export function getTcClassroomSignTexture(): THREE.CanvasTexture {
  const key = 'tc-classroom-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 224;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#3b5bdb');
  grad.addColorStop(1, '#2643b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 60px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLASS', W / 2, H * 0.36);
  ctx.fillText('ROOM', W / 2, H * 0.72);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Hanging blue-backed training schedule matrix clipboard mounted next to the Classroom door.
 */
export function getTcScheduleBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-schedule-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 320;
  const H = 440;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Blue folder backing
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 0, W, H);

  // Crisp white schedule sheet
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 12, W - 26, H - 24);

  // Navy header bar
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(22, 22, W - 42, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRAINING PLAN SCHEDULE', W / 2, 34);

  // Dense spreadsheet matrix rows matching real clipboard photo
  for (let r = 0; r < 24; r++) {
    const ry = 54 + r * 15;
    ctx.fillStyle = r % 2 === 0 ? '#eef2ff' : '#ffffff';
    ctx.fillRect(22, ry, W - 42, 13);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(22, ry, W - 42, 13);
    // Small colored status blocks along timeline
    const cIdx = (r * 5 + 3) % 7;
    ctx.fillStyle = r % 3 === 0 ? '#60a5fa' : r % 3 === 1 ? '#fbbf24' : '#34d399';
    ctx.fillRect(110 + cIdx * 22, ry + 2, 18, 9);
  }

  // Vertical column dividers
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  for (const vx of [96, 132, 168, 204, 240, 274]) {
    ctx.beginPath();
    ctx.moveTo(vx, 54);
    ctx.lineTo(vx, 414);
    ctx.stroke();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Wall-mounted STC Training Attendance / Check-in Display next to the Classroom door.
 */
export function getTcAttendanceScreenTexture(): THREE.CanvasTexture {
  const key = 'tc-attendance-screen-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 300;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Top light bar with STC logo
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, 38);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, W, 38);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STC', 16, 19);
  ctx.fillStyle = '#334155';
  ctx.font = '700 13px "Inter", sans-serif';
  ctx.fillText('ABSENSI TRAINING CENTER', 68, 19);

  // Left sidebar menu
  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(0, 38, 108, H - 38);
  ctx.fillStyle = '#3b82f6';
  drawRoundedRect(ctx, 10, 56, 88, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(14, 96 + i * 24, 68, 8);
  }

  // Main blue table header & attendee rows
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(124, 54, 370, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillText('CLASS ROOM — SCAN ID CARD PESERTA', 136, 67);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(124, 80, 370, 200);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(124, 80, 370, 200);

  for (let r = 0; r < 7; r++) {
    const ry = 98 + r * 26;
    ctx.fillStyle = r % 2 === 0 ? '#f8fafc' : '#ffffff';
    ctx.fillRect(128, ry - 8, 362, 22);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(138, ry, 140, 5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(300, ry, 80, 5);
    ctx.fillStyle = r < 4 ? '#22c55e' : '#cbd5e1';
    ctx.fillRect(424, ry - 3, 52, 11);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Blue acrylic "OFFICE ROOM" nameplate matching the Class Room signage style.
 */
export function getTcOfficeSignTexture(): THREE.CanvasTexture {
  const key = 'tc-office-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 224;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#3b5bdb');
  grad.addColorStop(1, '#2643b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 58px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OFFICE', W / 2, H * 0.36);
  ctx.fillText('ROOM', W / 2, H * 0.72);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Presentation TV slide displayed inside the Training Center Office Room (blue header + process diagram).
 */
export function getTcOfficeTvTexture(): THREE.CanvasTexture {
  const key = 'tc-office-tv-slide-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 288;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Soft lavender-white slide background matching photo
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#e0e7ff');
  bg.addColorStop(0.5, '#f5f3ff');
  bg.addColorStop(1, '#ede9fe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top blue slide title bar
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(0, 0, W, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('1. Process Training — Standard Operation', 20, 21);

  // Left diagram card (process step)
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 36, 76, 178, 152, 8);
  ctx.fill();
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#bfdbfe';
  ctx.fillRect(54, 96, 142, 82);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(72, 114, 48, 46);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(132, 118, 46, 42);
  ctx.fillStyle = '#334155';
  ctx.fillRect(56, 194, 138, 8);
  ctx.fillRect(56, 208, 96, 6);

  // Center arrow
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.moveTo(232, 144);
  ctx.lineTo(266, 144);
  ctx.lineTo(266, 132);
  ctx.lineTo(286, 152);
  ctx.lineTo(266, 172);
  ctx.lineTo(266, 160);
  ctx.lineTo(232, 160);
  ctx.closePath();
  ctx.fill();

  // Right diagram card (result / evaluation)
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 302, 76, 174, 152, 8);
  ctx.fill();
  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fce7f3';
  ctx.fillRect(320, 96, 138, 82);
  ctx.fillStyle = '#8b5cf6';
  ctx.fillRect(344, 118, 88, 38);
  ctx.fillStyle = '#334155';
  ctx.fillRect(322, 194, 134, 8);
  ctx.fillRect(322, 208, 102, 6);

  // Subtle footer strip
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, H - 18, W, 18);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Office Room whiteboard texture with neat handwritten schedule/KPI diagrams like in the photo.
 */
export function getTcWhiteboardNotesTexture(): THREE.CanvasTexture {
  const key = 'tc-office-wb-notes-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 300;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Faint marker grid & handwritten lines
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(310, 24);
  ctx.lineTo(310, H - 24);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  for (let i = 0; i < 8; i++) {
    const w = 140 + ((i * 53) % 120);
    ctx.fillRect(28, 32 + i * 24, w, 4);
  }
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 2;
  ctx.strokeRect(334, 34, 146, 94);
  ctx.fillStyle = '#475569';
  for (let j = 0; j < 5; j++) {
    ctx.fillRect(344, 48 + j * 16, 112 - (j % 2) * 28, 4);
  }
  ctx.strokeStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(336, 224);
  ctx.lineTo(378, 186);
  ctx.lineTo(420, 198);
  ctx.lineTo(468, 156);
  ctx.stroke();

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Framed Training / Quality Certificate mounted above the Office Room glass windows.
 */
export function getTcCertificateTexture(accentColor: string, title: string): THREE.CanvasTexture {
  const key = `tc-cert-${accentColor}-${title}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 260;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Decorative corner ribbon
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(W - 96, H);
  ctx.lineTo(W, H - 96);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, 68);

  ctx.fillStyle = '#64748b';
  ctx.fillRect(76, 108, 232, 7);
  ctx.fillRect(102, 128, 180, 6);
  ctx.fillRect(88, 148, 208, 6);

  // Gold seal stamp
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(W / 2, 198, 22, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 3-Panel "GAME ZONE BRAZILIAN" slanted board texture (numbered 1, 2, 3 with scattered 1-50 sheets).
 */
export function getTcBrazilianGameTexture(): THREE.CanvasTexture {
  const key = 'tc-brazilian-game-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1200;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal-blue acrylic board backing
  ctx.fillStyle = '#1e3a9a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  const sampleNums: Array<{ n: string; rx: number; ry: number; sz: number; rot: number }> = [
    { n: '13', rx: 0.14, ry: 0.12, sz: 34, rot: -0.05 },
    { n: '1', rx: 0.34, ry: 0.08, sz: 18, rot: 0.1 },
    { n: '29', rx: 0.42, ry: 0.12, sz: 22, rot: -0.15 },
    { n: '34', rx: 0.58, ry: 0.14, sz: 28, rot: 0.08 },
    { n: '46', rx: 0.84, ry: 0.12, sz: 34, rot: -0.06 },
    { n: '37', rx: 0.14, ry: 0.25, sz: 28, rot: 0.04 },
    { n: '41', rx: 0.34, ry: 0.22, sz: 20, rot: -0.1 },
    { n: '9', rx: 0.44, ry: 0.27, sz: 24, rot: 0.12 },
    { n: '26', rx: 0.66, ry: 0.27, sz: 46, rot: -0.14 },
    { n: '22', rx: 0.88, ry: 0.24, sz: 20, rot: 0.08 },
    { n: '25', rx: 0.24, ry: 0.36, sz: 22, rot: -0.08 },
    { n: '17', rx: 0.42, ry: 0.38, sz: 22, rot: 0.35 },
    { n: '38', rx: 0.56, ry: 0.38, sz: 26, rot: -0.05 },
    { n: '5', rx: 0.14, ry: 0.52, sz: 46, rot: 0.06 },
    { n: '45', rx: 0.36, ry: 0.5, sz: 24, rot: -0.1 },
    { n: '2', rx: 0.52, ry: 0.52, sz: 26, rot: 0.05 },
    { n: '50', rx: 0.8, ry: 0.52, sz: 34, rot: -0.04 },
    { n: '27', rx: 0.16, ry: 0.65, sz: 24, rot: -0.08 },
    { n: '19', rx: 0.36, ry: 0.64, sz: 24, rot: 0.08 },
    { n: '4', rx: 0.5, ry: 0.65, sz: 22, rot: -0.12 },
    { n: '20', rx: 0.68, ry: 0.67, sz: 36, rot: 0.42 },
    { n: '15', rx: 0.14, ry: 0.77, sz: 28, rot: 0.35 },
    { n: '7', rx: 0.3, ry: 0.78, sz: 20, rot: -0.06 },
    { n: '48', rx: 0.54, ry: 0.76, sz: 28, rot: 0.06 },
    { n: '40', rx: 0.84, ry: 0.78, sz: 24, rot: -0.1 },
    { n: '35', rx: 0.26, ry: 0.86, sz: 42, rot: 0.12 },
    { n: '16', rx: 0.48, ry: 0.9, sz: 26, rot: -0.05 },
    { n: '36', rx: 0.74, ry: 0.88, sz: 48, rot: 0.06 },
    { n: '32', rx: 0.54, ry: 0.96, sz: 22, rot: -0.08 },
  ];

  const colW = (W - 48) / 3;
  for (let i = 0; i < 3; i++) {
    const x0 = 18 + i * (colW + 6);
    const cx = x0 + colW / 2;

    // Column divider line
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 - 3, 18);
      ctx.lineTo(x0 - 3, H - 18);
      ctx.stroke();
    }

    // Top circular station number badge (1, 2, 3)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, 38, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), cx, 39);

    // Crisp white number-search worksheet
    const sx = x0 + 18;
    const sy = 74;
    const sw = colW - 36;
    const sh = H - 146;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, sw, sh);

    // Scattered 1-50 numbers
    ctx.fillStyle = '#1e293b';
    for (const item of sampleNums) {
      ctx.save();
      ctx.translate(sx + item.rx * sw, sy + item.ry * sh);
      ctx.rotate(item.rot);
      ctx.font = `700 ${item.sz}px "Inter", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.n, 0, 0);
      ctx.restore();
    }

    // Bottom caption pill "CARI & CORET ANGKA 1 - 50"
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(cx - 118, H - 52, 236, 30);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 118, H - 52, 236, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px "Inter", sans-serif';
    ctx.fillText('CARI & CORET ANGKA 1 - 50', cx, H - 37);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * White center placard mounted on the blue 5R Practice station: "AREA PRAKTEK 5R / (KONDISI IDEAL)".
 */
export function getTc5rPracticeSignTexture(): THREE.CanvasTexture {
  const key = 'tc-5r-practice-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 360;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 38px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AREA PRAKTEK 5R', W / 2, H * 0.36);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 32px "Inter", sans-serif';
  ctx.fillText('(KONDISI IDEAL)', W / 2, H * 0.62);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Interior panel texture for the clear-lidded Electrical / PLC Modular Control Trainer stand.
 */
export function getTcElectricalTrainerTexture(): THREE.CanvasTexture {
  const key = 'tc-electrical-trainer-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 400;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Brushed aluminum mounting backplate
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, W, H);

  // Slotted grey PVC wiring ducts (top, middle, bottom, left, right)
  ctx.fillStyle = '#64748b';
  ctx.fillRect(24, 24, W - 48, 28);
  ctx.fillRect(24, 178, W - 48, 28);
  ctx.fillRect(24, H - 52, W - 48, 28);
  ctx.fillRect(24, 24, 24, H - 48);
  ctx.fillRect(W - 48, 24, 24, H - 48);

  // Top row: pilot lamps & industrial pushbuttons (green, red, amber, blue)
  const btnCols = ['#22c55e', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ef4444'];
  btnCols.forEach((col, i) => {
    const bx = 86 + i * 68;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(bx, 110, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, 110, 15, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lower DIN rail with MCB breakers, contactors, and relay modules
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(62, 246, W - 124, 16);
  for (let m = 0; m < 8; m++) {
    const mx = 68 + m * 48;
    ctx.fillStyle = m % 3 === 0 ? '#1e293b' : '#f1f5f9';
    ctx.fillRect(mx, 220, 40, 78);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, 220, 40, 78);
    ctx.fillStyle = m % 2 === 0 ? '#2563eb' : '#ef4444';
    ctx.fillRect(mx + 8, 248, 24, 12);
  }

  // Laminated training manual booklet resting diagonally on center
  ctx.save();
  ctx.translate(W * 0.52, H * 0.48);
  ctx.rotate(-0.08);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-108, -76, 216, 152);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 4;
  ctx.strokeRect(-108, -76, 216, 152);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(-98, -66, 196, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MODULAR TRAINER', 0, -51);
  ctx.fillStyle = '#334155';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillText('ELECTRICAL CONTROL BASIC', 0, -14);
  ctx.fillStyle = '#94a3b8';
  for (let r = 0; r < 4; r++) {
    ctx.fillRect(-84, 10 + r * 14, 168, 5);
  }
  ctx.restore();

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Overhead blue hanging zone placard "BASIC SKILL" or "GAME ZONE BRAZILIAN".
 */
export function getTcBasicSkillSignTexture(line1: string, line2?: string): THREE.CanvasTexture {
  const key = `tc-bs-sign-${line1}-${line2 ?? ''}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 168;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2563eb');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = '800 40px "Inter", sans-serif';
    ctx.fillText(line1, W / 2, H * 0.36);
    ctx.font = '700 32px "Inter", sans-serif';
    ctx.fillStyle = '#dbeafe';
    ctx.fillText(line2, W / 2, H * 0.72);
  } else {
    ctx.font = '800 54px "Inter", sans-serif';
    ctx.fillText(line1, W / 2, H / 2 + 2);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Slanted "MODUL TRAINING" binder & laminated module rack face facing the Class Room:
 * - Royal blue top/perimeter frame
 * - Top-left white "Daftar Buku Modul Training" index sheet
 * - Two rows of ~24 overlapping light-blue/white laminated training modules with dark spine clips
 * - Far-right black binders (top) and yellow + red binders (bottom)
 */
export function getTcModulTrainingTexture(): THREE.CanvasTexture {
  const key = 'tc-modul-training-rack-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1280;
  const H = 600;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal-blue backing board
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Two tiers of overlapping laminated training module booklets (top row + bottom row)
  const drawModuleRow = (yTop: number, rowH: number, startX: number, endX: number, count: number) => {
    const step = (endX - startX) / count;
    for (let i = 0; i < count; i++) {
      const mx = startX + i * step;
      const mw = step + 18;
      ctx.fillStyle = i % 3 === 0 ? '#e0f2fe' : i % 3 === 1 ? '#f1f5f9' : '#dbeafe';
      ctx.fillRect(mx, yTop, mw, rowH);
      ctx.fillStyle = i % 4 === 0 ? '#14532d' : '#1e293b';
      ctx.fillRect(mx, yTop, 11, rowH);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(mx + 12, yTop, 5, rowH);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(mx + 18, yTop + 18, Math.min(26, step * 0.7), 6);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(mx + 18, yTop + 34, Math.min(22, step * 0.6), 4);
      ctx.fillRect(mx + 18, yTop + 46, Math.min(24, step * 0.65), 4);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx, yTop, mw, rowH);
    }
  };

  drawModuleRow(52, 236, 212, 1085, 24);
  drawModuleRow(312, 242, 34, 1150, 26);

  // Top-left white "Daftar Buku Modul Training" index sheet
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(28, 52, 174, 236);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 52, 174, 236);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(36, 62, 158, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 9px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DAFTAR BUKU MODUL TRAINING', 115, 71);
  for (let r = 0; r < 18; r++) {
    ctx.fillStyle = r % 2 === 0 ? '#e2e8f0' : '#f8fafc';
    ctx.fillRect(36, 86 + r * 10.5, 158, 8.5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(42, 89 + r * 10.5, 96, 2.5);
  }

  // Far-right top: 2 sleek black binders
  for (let b = 0; b < 2; b++) {
    const bx = 1090 + b * 66;
    ctx.fillStyle = b === 0 ? '#111827' : '#1f2937';
    ctx.fillRect(bx, 48, 86, 240);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 48, 86, 240);
  }

  // Far-right bottom: yellow + bright red binders
  ctx.fillStyle = '#eab308';
  ctx.fillRect(1154, 310, 44, 244);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(1182, 310, 74, 244);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 2;
  ctx.strokeRect(1182, 310, 74, 244);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Forest-green Safety Zone Archway top header:
 * "KESELAMATAN KERJA ADALAH YANG UTAMA / Safety Adalah Pintu Menuju Pekerjaan Lainnya..."
 */
export function getTcSafetyArchHeaderTexture(): THREE.CanvasTexture {
  const key = 'tc-safety-arch-header-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 220;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0f7340');
  g.addColorStop(1, '#09522c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KESELAMATAN KERJA ADALAH YANG UTAMA', W / 2, 82);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 23px "Inter", sans-serif';
  ctx.fillText('Safety Adalah Pintu Menuju Pekerjaan Lainnya, Marilah Kita Lalui Pintu Ini', W / 2, 152);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Forest-green vertical archway pillars ("BERDOA SEBELUM BEKERJA" / "RAIH ZERO ACCIDENT").
 */
export function getTcSafetyPillarTexture(side: 'left' | 'right'): THREE.CanvasTexture {
  const key = `tc-safety-pillar-${side}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0c6838';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (side === 'left') {
    // Top white badge with colorful safety icon rosette
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(24, 34, W - 48, 176);
    const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6', '#06b6d4'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(W / 2 + Math.cos(a) * 44, 122 + Math.sin(a) * 44, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(W / 2, 122, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Inter", sans-serif';
    ctx.fillText('BERDOA', W / 2, 290);
    ctx.fillText('SEBELUM', W / 2, 336);
    ctx.fillText('BEKERJA', W / 2, 382);

    // Middle white square with K3 green gear + cross emblem
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(24, 460, W - 48, 210);
    ctx.strokeStyle = '#0c6838';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(W / 2, 565, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0c6838';
    ctx.fillRect(W / 2 - 14, 520, 28, 90);
    ctx.fillRect(W / 2 - 45, 551, 90, 28);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px "Inter", sans-serif';
    ctx.fillText('K3 & 5S', W / 2, 760);
    ctx.fillText('KUNCI', W / 2, 804);
    ctx.fillText('SELAMAT', W / 2, 848);
  } else {
    // Top white badge with SHTS isometric hexagon mark
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(24, 34, W - 48, 176);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = W / 2 + Math.cos(a) * 58;
      const py = 122 + Math.sin(a) * 58;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 28px "Inter", sans-serif';
    ctx.fillText('SHTS', W / 2, 124);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px "Inter", sans-serif';
    ctx.fillText('RAIH', W / 2, 290);
    ctx.fillText('ZERO', W / 2, 336);
    ctx.fillText('ACCIDENT', W / 2, 382);

    // Middle green circular 5R badge
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(W / 2, 565, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(W / 2, 565, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px "Inter", sans-serif';
    ctx.fillText('5R', W / 2, 568);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Inter", sans-serif';
    ctx.fillText('PAKAILAH', W / 2, 760);
    ctx.fillText('APD', W / 2, 804);
    ctx.fillText('DENGAN', W / 2, 848);
    ctx.fillText('BENAR', W / 2, 892);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Left low front wall of Safety Zone:
 * Left half: "STOP & THINK / WORK SMART WORK SAFE" yellow/red hazard poster
 * Right half: "Utamakan Safety / SAFETY FIRST Bekerjalah Dengan Aman" green/white poster
 */
export function getTcSafetyFrontLeftWallTexture(): THREE.CanvasTexture {
  const key = 'tc-safety-front-left-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // White base frame
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // LEFT HALF: Yellow & Red "STOP & THINK / SAFETY STARTS WITH ME"
  ctx.fillStyle = '#facc15';
  ctx.fillRect(14, 14, 480, H - 28);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 480, H - 28);

  // Red STOP octagon
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(124, 102, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STOP', 124, 78);
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillText('&', 124, 104);
  ctx.font = '900 26px "Inter", sans-serif';
  ctx.fillText('THINK', 124, 130);

  // Black box "WORK SMART. WORK SAFE."
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(244, 34, 224, 120);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 26px "Inter", sans-serif';
  ctx.fillText('WORK SMART.', 356, 74);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WORK SAFE.', 356, 118);

  // Red mid ribbon "WATCH WHERE YOU'RE GOING"
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(22, 184, 464, 128);
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(254, 240, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.fillText('SAFETY', 254, 232);
  ctx.font = '800 15px "Inter", sans-serif';
  ctx.fillText('FIRST', 254, 256);

  // Bottom yellow strip with hazard pictograms & black/yellow stripes
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(100 + i * 150, 368, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(88 + i * 150, 354, 24, 28);
  }
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(22, 434, 464, 48);
  ctx.fillStyle = '#facc15';
  for (let s = 0; s < 14; s++) {
    ctx.beginPath();
    ctx.moveTo(30 + s * 36, 482);
    ctx.lineTo(48 + s * 36, 482);
    ctx.lineTo(64 + s * 36, 434);
    ctx.lineTo(46 + s * 36, 434);
    ctx.closePath();
    ctx.fill();
  }

  // RIGHT HALF: Green & White "Utamakan Safety / SAFETY FIRST"
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(514, 14, 496, 236);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 66px Georgia, serif';
  ctx.fillText('Utamakan', 762, 102);
  ctx.font = 'italic 900 72px Georgia, serif';
  ctx.fillText('Safety', 762, 186);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(514, 250, 496, 248);
  // Circular green SAFETY FIRST emblem
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(762, 376, 104, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#15803d';
  ctx.fillRect(742, 312, 40, 128);
  ctx.fillRect(698, 356, 128, 40);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px "Inter", sans-serif';
  ctx.fillText('Bekerjalah', 762, 344);
  ctx.fillText('Dengan Aman', 762, 396);
  ctx.fillStyle = '#15803d';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.fillText('SAFETY FIRST', 762, 456);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Right low front wall of Safety Zone:
 * Left half: "5R CEGAH KECELAKAAN KERJA DENGAN BUDAYA 5R" circular infographic
 * Right half: "MARI KITA BUDAYAKAN 5S" (Senyum, Sapa, Salam, Sopan, Santun)
 */
export function getTcSafetyFrontRightWallTexture(): THREE.CanvasTexture {
  const key = 'tc-safety-front-right-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // LEFT PANEL: 5R Infographic (light sky-mint background)
  const g1 = ctx.createLinearGradient(0, 0, 0, H);
  g1.addColorStop(0, '#e0f2fe');
  g1.addColorStop(1, '#dcfce7');
  ctx.fillStyle = g1;
  ctx.fillRect(14, 14, 488, H - 28);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 488, H - 28);

  ctx.fillStyle = '#15803d';
  ctx.font = '900 44px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('5R', 34, 62);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 19px "Inter", sans-serif';
  ctx.fillText('CEGAH KECELAKAAN KERJA', 102, 50);
  ctx.fillText('DENGAN BUDAYA 5R', 102, 76);

  const items5r = [
    { lbl: '1. RINGKAS', x: 258, y: 158, col: '#2563eb' },
    { lbl: '2. RAPI', x: 392, y: 248, col: '#0284c7' },
    { lbl: '3. RESIK', x: 356, y: 394, col: '#16a34a' },
    { lbl: '4. RAWAT', x: 152, y: 394, col: '#0d9488' },
    { lbl: '5. RAJIN', x: 118, y: 248, col: '#4f46e5' },
  ];
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(258, 294, 114, 0, Math.PI * 2);
  ctx.stroke();

  items5r.forEach((it) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(it.x, it.y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = it.col;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = it.col;
    ctx.font = '800 14px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.lbl, it.x, it.y);
  });

  // RIGHT PANEL: "MARI KITA BUDAYAKAN 5S" (Senyum, Sapa, Salam, Sopan, Santun)
  const g2 = ctx.createLinearGradient(516, 0, 516, H);
  g2.addColorStop(0, '#bae6fd');
  g2.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = g2;
  ctx.fillRect(516, 14, 494, H - 28);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 4;
  ctx.strokeRect(516, 14, 494, H - 28);

  ctx.fillStyle = '#b45309';
  ctx.font = '900 32px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MARI KITA', 540, 54);
  ctx.fillText('BUDAYAKAN', 540, 90);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(776, 26, 214, 80);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 62px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('5S', 883, 70);

  const s5List = ['SENYUM', 'SAPA', 'SALAM', 'SOPAN', 'SANTUN'];
  s5List.forEach((word, i) => {
    const ry = 132 + i * 70;
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(558, ry, 424, 52);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(572, ry + 26, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(word, 610, ry + 20);
    ctx.fillStyle = '#bfdbfe';
    ctx.font = '500 12px "Inter", sans-serif';
    ctx.fillText('Budaya positif PT Saga Hikari Tekindo Sejati', 610, ry + 39);
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 5S / APD mini cartoon operator tabletop placards sitting atop the right low Safety wall.
 */
export function getTcSafetyMiniCardTexture(idx: number): THREE.CanvasTexture {
  const key = `tc-safety-mini-card-${idx}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const titles = ['SENYUM', 'SAPA', 'SALAM', 'SOPAN', 'SANTUN'];
  const W = 256;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(16, 16, W - 32, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titles[idx % titles.length], W / 2, 38);

  // Cute stylized cartoon operator pair illustration
  for (const dx of [-42, 42]) {
    ctx.fillStyle = '#fcd34d';
    ctx.beginPath();
    ctx.arc(W / 2 + dx, 128, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(W / 2 + dx - 18, 152, 36, 56);
    ctx.fillStyle = '#334155';
    ctx.fillRect(W / 2 + dx - 16, 208, 14, 52);
    ctx.fillRect(W / 2 + dx + 2, 208, 14, 52);
  }
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(24, 268, W - 48, 28);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tall royal-blue APD Check Mirror side frame cards ("SUDAHKAH ANDA RAPI HARI INI?").
 */
export function getTcSafetyApdStripTexture(side: 'left' | 'right'): THREE.CanvasTexture {
  const key = `tc-safety-apd-strip-${side}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const labels =
    side === 'left'
      ? ['TOPI SAGA', 'ID CARD', 'IKAT PINGGANG']
      : ['SERAGAM', 'CELANA', 'SEPATU SAFETY'];
  const W = 220;
  const H = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  labels.forEach((lbl, i) => {
    const y0 = 36 + i * 288;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(20, y0, W - 40, 224);
    // Stylized dark silhouette icon inside white card
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(W / 2, y0 + 96, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(36, y0 + 162, W - 72, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 19px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, W / 2, y0 + 182);
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Interior posters for Safety Zone:
 * - 'budaya5r': yellow-framed blue "BUDAYA KERJA 5R" poster on Simulator 5R booth
 * - 'handrail': "PEGANG HANDRAIL SAAT NAIK/TURUN TANGGA"
 * - 'wheel5s': colorful 5S circular wheel diagram
 * - 'apdCommit': white APD commitment poster
 * - 'abnormal': yellow-framed "ABNORMAL SAFETY" board near Heading simulator
 * - 'boxRule': slanted blue plaque "Tumpukan Box Maksimal 4 / Box harus tertutup rapat"
 * - 'policy': East wall "KEBIJAKAN PERUSAHAAN / CORPORATE VALUES"
 */
export function getTcSafetyPosterTexture(
  kind: 'budaya5r' | 'handrail' | 'wheel5s' | 'apdCommit' | 'abnormal' | 'boxRule' | 'policy'
): THREE.CanvasTexture {
  const key = `tc-safety-poster-${kind}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = kind === 'budaya5r' || kind === 'handrail' || kind === 'abnormal' || kind === 'policy' ? 680 : 380;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'budaya5r') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 24, 0, H - 24);
    g.addColorStop(0, '#38bdf8');
    g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g;
    ctx.fillRect(22, 22, W - 44, H - 44);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 38px "Inter", sans-serif';
    ctx.fillText('BUDAYA KERJA', W / 2, 84);
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 62px "Inter", sans-serif';
    ctx.fillText('5R', W / 2, 146);
    const list = ['1. RINGKAS', '2. RAPI', '3. RESIK', '4. RAWAT', '5. RAJIN'];
    list.forEach((t, i) => {
      const y = 224 + i * 84;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(54, y - 26, W - 108, 54);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '800 24px "Inter", sans-serif';
      ctx.fillText(t, W / 2, y);
    });
  } else if (kind === 'handrail') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 30px "Inter", sans-serif';
    ctx.fillText('PEGANG HANDRAIL', W / 2, 74);
    ctx.fillText('SAAT NAIK / TURUN', W / 2, 118);
    ctx.fillText('TANGGA', W / 2, 162);
    ctx.fillStyle = '#475569';
    ctx.fillRect(56, 220, W - 112, 360);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(86, 530);
    ctx.lineTo(426, 260);
    ctx.stroke();
  } else if (kind === 'wheel5s') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    const cols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6'];
    cols.forEach((col, i) => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(W / 2 + Math.cos(a) * 92, H / 2 + Math.sin(a) * 92, 46, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px "Inter", sans-serif';
    ctx.fillText('5S', W / 2, H / 2 + 2);
  } else if (kind === 'apdCommit') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 22px "Inter", sans-serif';
    ctx.fillText('SAYA BERKOMITMEN MENGGUNAKAN', W / 2, 54);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = '900 28px "Inter", sans-serif';
    ctx.fillText('APD LENGKAP & STANDAR K3', W / 2, 92);
    for (let r = 0; r < 5; r++) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(116, 134 + r * 42, 280, 26);
    }
  } else if (kind === 'abnormal') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(18, 18, W - 36, H - 36);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(36, 36, W - 72, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Inter", sans-serif';
    ctx.fillText('ABNORMAL SAFETY', W / 2, 68);
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(48, 134 + r * 140, W - 96, 108);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px "Inter", sans-serif';
      ctx.fillText(`LANGKAH ${r + 1}: STOP - CALL - WAIT`, W / 2, 188 + r * 140);
    }
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillText('SAFETY FIRST', W / 2, 608);
  } else if (kind === 'boxRule') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1e3a8a');
    g.addColorStop(1, '#2563eb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Inter", sans-serif';
    ctx.fillText('ATURAN TUMPUKAN BOX', W / 2, 74);
    ctx.fillStyle = '#fde047';
    ctx.font = '800 26px "Inter", sans-serif';
    ctx.fillText('• Tumpukan Box Maksimal 4', W / 2, 154);
    ctx.fillText('• Box Harus Tertutup Rapat', W / 2, 224);
    ctx.fillText('• Tumpukan Box Rapi & Sejajar', W / 2, 294);
  } else {
    // 'policy': Kebijakan Perusahaan & Corporate Values
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(26, 26, W - 52, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Inter", sans-serif';
    ctx.fillText('CORPORATE VALUES & KEBIJAKAN K3', W / 2, 60);
    const sections = ['QUALITY & SAFETY FIRST', 'INNOVATION', 'RESPECT & TEAMWORK', 'ZERO ACCIDENT TARGET'];
    sections.forEach((sec, i) => {
      const y = 148 + i * 124;
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '800 24px "Inter", sans-serif';
      ctx.fillText(sec, W / 2, y);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(58, y + 24, W - 116, 12);
      ctx.fillRect(88, y + 46, W - 176, 12);
    });
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Full-body distracted-walking awareness standee ("BAHAYA BERJALAN SAMBIL MAIN HP") inside Safety Zone.
 */
export function getTcSafetyDistractedStandeeTexture(): THREE.CanvasTexture {
  const key = 'tc-safety-distracted-standee-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 420;
  const H = 960;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Factory floor background inside standee photo
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#334155');
  bg.addColorStop(0.65, '#1e293b');
  bg.addColorStop(0.66, '#0d7244');
  bg.addColorStop(1, '#475569');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Zebra stripes at bottom of standee graphic
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(42 + i * 74, H - 150, 44, 120);
  }

  // Stylized worker silhouette looking down at green smartphone
  ctx.fillStyle = '#e5b899'; // head
  ctx.beginPath();
  ctx.ellipse(W / 2, 224, 52, 64, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b'; // hair
  ctx.beginPath();
  ctx.arc(W / 2, 198, 52, Math.PI, Math.PI * 2);
  ctx.fill();

  // White/navy company polo shirt
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(102, 294, 216, 250);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(88, 294, 46, 130);
  ctx.fillRect(286, 294, 46, 130);

  // Arms holding smartphone in center
  ctx.fillStyle = '#e5b899';
  ctx.fillRect(118, 412, 72, 34);
  ctx.fillRect(230, 412, 72, 34);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(190, 354, 40, 72);

  // Grey trousers & dark shoes
  ctx.fillStyle = '#64748b';
  ctx.fillRect(120, 544, 80, 290);
  ctx.fillRect(216, 544, 80, 290);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(114, 828, 84, 44);
  ctx.fillRect(216, 828, 84, 44);

  // Top warning banner
  ctx.fillStyle = 'rgba(220,38,38,0.92)';
  ctx.fillRect(18, 18, W - 36, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JANGAN MAIN HP SAAT JALAN!', W / 2, 48);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Green floor stencil with white shoeprints & pointing safety check ("TUNJUK & SEBUT").
 */
export function getTcSafetyFootprintTexture(): THREE.CanvasTexture {
  const key = 'tc-safety-footprint-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d7244';
  ctx.fillRect(0, 0, W, H);

  // Two crisp white shoeprints
  ctx.fillStyle = '#ffffff';
  for (const dx of [-34, 34]) {
    ctx.beginPath();
    ctx.ellipse(W / 2 + dx, 146, 20, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(W / 2 + dx, 208, 16, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // White left/right arrow above shoeprints
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(46, 58);
  ctx.lineTo(210, 58);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STOP & LIHAT', W / 2, 34);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tall standing board "PERHATIKAN RAMBU-RAMBU SAFETY" (2x4 grid of 8 mandatory blue safety signs).
 */
export function getTcSafetySignsStandTexture(): THREE.CanvasTexture {
  const key = 'tc-safety-signs-stand-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 1280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal-blue rounded-top base board
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Top gold/ochre header bar "PERHATIKAN RAMBU-RAMBU SAFETY"
  ctx.fillStyle = '#b48a1e';
  ctx.fillRect(18, 22, W - 36, 94);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 22, W - 36, 94);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 26px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PERHATIKAN', W / 2, 52);
  ctx.font = '900 24px "Inter", sans-serif';
  ctx.fillText('RAMBU - RAMBU SAFETY', W / 2, 88);

  const signs = [
    ['GUNAKAN HELM', 'KESELAMATAN'],
    ['GUNAKAN', 'PELINDUNG', 'PENDENGARAN'],
    ['GUNAKAN', 'KACAMATA LAS'],
    ['GUNAKAN', 'KACAMATA', 'KESELAMATAN'],
    ['GUNAKAN', 'SARUNG TANGAN'],
    ['GUNAKAN', 'PEGANGAN', 'TANGAN'],
    ['PASTIKAN', 'SUSUNAN', 'BARANG RAPI'],
    ['Gunakan', 'sepatu safety'],
  ];

  const cellW = 224;
  const cellH = 258;
  const startX = 24;
  const startY = 136;

  signs.forEach((lines, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (cellW + 16);
    const y = startY + row * (cellH + 14);
    const cx = x + cellW / 2;
    const cy = y + 88;

    // White card border + interior
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 4, y + 4, cellW - 8, cellH - 8);

    // Blue circular mandatory sign
    ctx.fillStyle = '#173775';
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white stylized safety pictogram per cell
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    if (idx === 0) {
      // Hard hat
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 40, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - 48, cy + 4, 96, 12);
    } else if (idx === 1) {
      // Earmuffs
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 34, Math.PI, 0);
      ctx.stroke();
      ctx.fillRect(cx - 44, cy - 2, 18, 34);
      ctx.fillRect(cx + 26, cy - 2, 18, 34);
    } else if (idx === 2 || idx === 3) {
      // Goggles / Safety glasses
      ctx.beginPath();
      ctx.arc(cx - 22, cy, 20, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 8, cy - 6, 16, 12);
    } else if (idx === 4) {
      // Safety glove
      ctx.fillRect(cx - 22, cy - 4, 44, 38);
      for (let f = 0; f < 4; f++) {
        ctx.fillRect(cx - 22 + f * 12, cy - 34, 8, 32);
      }
      ctx.fillRect(cx - 34, cy - 6, 12, 24);
    } else if (idx === 5) {
      // Handrail + stairs
      ctx.beginPath();
      ctx.moveTo(cx - 36, cy - 20);
      ctx.lineTo(cx + 36, cy + 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 6, cy - 26, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 12, cy - 10, 12, 26);
    } else if (idx === 6) {
      // Neat box stacking
      ctx.fillRect(cx - 30, cy - 28, 22, 22);
      ctx.fillRect(cx + 4, cy - 32, 24, 18);
      ctx.fillRect(cx + 4, cy - 10, 24, 18);
      ctx.fillRect(cx + 4, cy + 12, 24, 18);
    } else {
      // Safety boots
      ctx.fillRect(cx - 26, cy - 34, 22, 54);
      ctx.fillRect(cx - 26, cy + 6, 44, 18);
      ctx.fillRect(cx + 2, cy - 26, 20, 44);
      ctx.fillRect(cx + 2, cy + 12, 34, 16);
    }

    // Dark-blue caption box at bottom of card
    ctx.fillStyle = '#173775';
    ctx.fillRect(x + 8, y + 170, cellW - 16, 80);
    ctx.fillStyle = '#ffffff';
    ctx.font = lines.length > 2 ? '800 16px "Inter", sans-serif' : '800 18px "Inter", sans-serif';
    lines.forEach((ln, li) => {
      const ly = y + 210 + (li - (lines.length - 1) / 2) * 21;
      ctx.fillText(ln, cx, ly);
    });
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Long royal-blue "WORK HABITS" partition board (4x5 illustrated SOP cards + right-side HOREKA cartoon panel).
 */
export function getTcWorkHabitsBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-work-habits-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1536;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal-blue board body
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Header strip "WORK HABITS"
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(14, 14, 1240, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WORK HABITS', 620, 40);

  // Small right-side badge "12 HABIT"
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(1110, 22, 132, 36);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillText('12 HABIT', 1176, 40);

  // 4 rows x 5 columns of crisp white illustrated Work Habit cards
  const cols = 5;
  const rows = 4;
  const gx0 = 24;
  const gy0 = 80;
  const gw = 234;
  const gh = 122;
  const gapX = 14;
  const gapY = 14;
  const accentCols = ['#2563eb', '#0284c7', '#16a34a', '#d97706', '#4f46e5'];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = gx0 + col * (gw + gapX);
      const cy = gy0 + r * (gh + gapY);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx, cy, gw, gh);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy, gw, gh);

      // Mini blue header bar on card
      ctx.fillStyle = accentCols[(r + col) % accentCols.length];
      ctx.fillRect(cx + 8, cy + 8, gw - 16, 18);

      // Left text lines + right mini operator illustration box
      ctx.fillStyle = '#64748b';
      for (let l = 0; l < 5; l++) {
        ctx.fillRect(cx + 10, cy + 36 + l * 14, 114 - (l % 2) * 18, 6);
      }
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(cx + 136, cy + 34, 86, 76);
      // Stylized mini worker icon inside illustration box
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx + 179, cy + 54, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(cx + 168, cy + 68, 22, 26);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx + 170, cy + 94, 7, 14);
      ctx.fillRect(cx + 181, cy + 94, 7, 14);
    }
  }

  // Far-right tall vertical "HOREKA / WORK HABITS" cartoon poster panel
  const px = 1272;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(px, 18, 244, H - 36);
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 6;
  ctx.strokeRect(px, 18, 244, H - 36);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(px + 14, 30, 216, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.fillText('HOREKA', px + 122, 52);

  // Cute large cartoon safety operator figure
  ctx.fillStyle = '#fcd34d';
  ctx.beginPath();
  ctx.arc(px + 122, 210, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(px + 122, 194, 44, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(px + 86, 258, 72, 118);
  ctx.fillStyle = '#334155';
  ctx.fillRect(px + 92, 376, 26, 110);
  ctx.fillRect(px + 126, 376, 26, 110);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillText('BUDAYAKAN KERJA AMAN', px + 122, 548);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * North face of Safety Zone partition wall facing Basic Mentality bay ("SOP 5R" card grid).
 */
export function getTcSop5rWallTexture(): THREE.CanvasTexture {
  const key = 'tc-sop-5r-wall-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1408;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Section header banners
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(14, 14, W - 28, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOP 5R  •  BUDAYAKAN 5R  •  KESEHATAN & KESELAMATAN KERJA', W / 2, 36);

  // 3 rows x 8 columns of white framed SOP cards
  const cols = 8;
  const rows = 3;
  const cw = 156;
  const ch = 128;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = 22 + col * 172;
      const y = 74 + r * 140;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = '#bfdbfe';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);
      ctx.fillStyle = r === 0 ? '#2563eb' : r === 1 ? '#0ea5e9' : '#16a34a';
      ctx.fillRect(x + 8, y + 8, cw - 16, 16);
      ctx.fillStyle = '#94a3b8';
      for (let l = 0; l < 4; l++) {
        ctx.fillRect(x + 10, y + 34 + l * 16, cw - 20 - (l % 2) * 24, 6);
      }
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(x + 12, y + 96, cw - 24, 22);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Warm cream scroll banner "KEBIJAKAN PERUSAHAAN" mounted on the East outer wall of Basic Mentality bay.
 */
export function getTcKebijakanBannerTexture(): THREE.CanvasTexture {
  const key = 'tc-kebijakan-banner-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#c8b89a');
  g.addColorStop(0.5, '#dfd3bc');
  g.addColorStop(1, '#c3b293');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#78684e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = '#4a3d2a';
  ctx.font = '900 30px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KEBIJAKAN', W / 2, 56);
  ctx.fillText('PERUSAHAAN', W / 2, 92);

  // Subtle horizontal divider & structured policy text bars
  ctx.fillStyle = '#78684e';
  ctx.fillRect(48, 122, W - 96, 4);

  const headings = ['I. VISI', 'II. MISI', 'III. KEBIJAKAN MUTU, LINGKUNGAN & K3'];
  let y = 160;
  headings.forEach((h, hi) => {
    ctx.fillStyle = '#3b2f1e';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(h, 42, y);
    y += 26;
    const lines = hi === 2 ? 9 : 4;
    ctx.fillStyle = '#6b5c43';
    for (let l = 0; l < lines; l++) {
      ctx.fillRect(42, y, W - 84 - (l % 3) * 32, 7);
      y += 18;
    }
    y += 18;
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Wide white wall poster "CORPORATE VALUES" with colorful 6-petal H-I-K-A-R-I hexagon diagram (Photo 2).
 */
export function getTcCorporateValuesTexture(): THREE.CanvasTexture {
  const key = 'tc-corporate-values-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 560;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Top-left SHTS mark & top-right K3/5R green circles
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 5;
  ctx.strokeRect(28, 22, 68, 52);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 18px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHTS', 62, 48);

  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(W - 110, 48, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(W - 52, 48, 24, 0, Math.PI * 2);
  ctx.fill();

  // Header "CORPORATE VALUES"
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px "Inter", sans-serif';
  ctx.fillText('CORPORATE VALUES', W / 2, 42);
  ctx.fillStyle = '#475569';
  ctx.font = '600 14px "Inter", sans-serif';
  ctx.fillText('PT SAGA HIKARI TEKINDO SEJATI — HUMAN DEVELOPMENT • INTEGRITY • KINDNESS • ACCOUNTABILITY • RESPECT • INNOVATION', W / 2, 74);

  // Central colorful 6-petal H-I-K-A-R-I hexagon diagram
  const cx = W / 2;
  const cy = 318;
  const petals = [
    { ch: 'H', lbl: 'Human Development', col: '#2563eb', lx: cx, ly: 132 },
    { ch: 'I', lbl: 'Integrity', col: '#0284c7', lx: cx + 290, ly: 224 },
    { ch: 'K', lbl: 'Kindness', col: '#16a34a', lx: cx + 290, ly: 394 },
    { ch: 'A', lbl: 'Accountability', col: '#dc2626', lx: cx, ly: 504 },
    { ch: 'R', lbl: 'Respect', col: '#7c3aed', lx: cx - 290, ly: 394 },
    { ch: 'I', lbl: 'Innovation', col: '#eab308', lx: cx - 290, ly: 224 },
  ];

  petals.forEach((p, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * 96;
    const py = cy + Math.sin(a) * 96;
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.arc(px, py, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Inter", sans-serif';
    ctx.fillText(p.ch, px, py + 2);

    // Side callout title & subtle text lines
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.fillText(p.lbl, p.lx, p.ly);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(p.lx - 90, p.ly + 16, 180, 6);
    ctx.fillRect(p.lx - 72, p.ly + 28, 144, 6);
  });

  // Center silver VALUES core circle
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px "Inter", sans-serif';
  ctx.fillText('VALUES', cx, cy + 1);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Green/Red/Yellow "SAFETY RULE — STOP CALL WAIT (SCW)" poster on the North-West partition of Product Knowledge.
 */
export function getTcScwPosterTexture(): THREE.CanvasTexture {
  const key = 'tc-scw-poster-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 768;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Vibrant emerald-green outer panel
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Top header "SAFETY RULE / STOP CALL WAIT (SCW)"
  ctx.fillStyle = '#0f5132';
  ctx.fillRect(14, 14, W - 28, 108);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAFETY RULE', W / 2, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Inter", sans-serif';
  ctx.fillText('STOP CALL WAIT (SCW)', W / 2, 82);

  // Red banner strip
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(14, 126, W - 28, 44);
  ctx.fillStyle = '#fef08a';
  ctx.font = '700 17px "Inter", sans-serif';
  ctx.fillText('STOP - CALL - WAIT (SCW) dilakukan saat menemui kondisi abnormal / tidak standar', W / 2, 148);

  // Bright yellow "CONTOH ABNORMALITY" box
  ctx.fillStyle = '#fde047';
  ctx.fillRect(22, 182, W - 44, 134);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 182, W - 44, 134);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 18px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CONTOH ABNORMALITY:', 38, 206);
  ctx.fillStyle = '#334155';
  for (let l = 0; l < 4; l++) {
    ctx.fillRect(38, 228 + l * 20, W - 110 - (l % 2) * 80, 8);
  }

  // 3 bright lime-green vertical columns: STOP | CALL | WAIT
  const cols = ['STOP', 'CALL', 'WAIT'];
  const colW = 224;
  cols.forEach((lbl, i) => {
    const x = 24 + i * (colW + 24);
    const y = 334;
    ctx.fillStyle = '#bef264';
    ctx.fillRect(x, y, colW, 280);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, colW, 280);

    ctx.fillStyle = '#14532d';
    ctx.font = '900 28px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, x + colW / 2, y + 32);

    // Cute yellow icon badge inside each column
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x + colW / 2, y + 106, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#365314';
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(x + 22, y + 170 + r * 22, colW - 44, 8);
    }
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * White technical automotive & motorcycle bolt/fastener application poster on East wall (Photo left poster).
 */
export function getTcVehiclePartsPosterTexture(): THREE.CanvasTexture {
  const key = 'tc-vehicle-parts-poster-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Red title header pill
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(96, 18, W - 192, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRODUCT APPLICATION — 4W & 2W', W / 2, 35);

  // Top section: stylized Car silhouette + red callout dots/lines
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(142, 114, 228, 72, 18);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.roundRect(182, 86, 136, 42, 14);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(192, 186, 22, 0, Math.PI * 2);
  ctx.arc(320, 186, 22, 0, Math.PI * 2);
  ctx.fill();

  // Callout fastener cards around Car
  for (let i = 0; i < 6; i++) {
    const lx = i < 3 ? 24 : W - 114;
    const ly = 84 + (i % 3) * 62;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + (i < 3 ? 90 : 0), ly + 18);
    ctx.lineTo(256, 145);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(lx, ly, 90, 38);
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx + 8, ly + 12, 74, 6);
    ctx.fillRect(lx + 8, ly + 24, 52, 5);
  }

  // Divider line
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 326);
  ctx.lineTo(W - 28, 326);
  ctx.stroke();

  // Bottom section: stylized Motorcycle silhouette + red callout cards
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(178, 496, 36, 0, Math.PI * 2);
  ctx.arc(334, 496, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(178, 496, 16, 0, Math.PI * 2);
  ctx.arc(334, 496, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(190, 412, 134, 48);
  ctx.fillRect(284, 384, 38, 44);

  for (let i = 0; i < 6; i++) {
    const lx = i < 3 ? 24 : W - 114;
    const ly = 376 + (i % 3) * 76;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + (i < 3 ? 90 : 0), ly + 18);
    ctx.lineTo(256, 464);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(lx, ly, 90, 42);
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx + 8, ly + 12, 74, 6);
    ctx.fillRect(lx + 8, ly + 26, 56, 5);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Wide white-and-green-framed engineering CAD technical blueprint mounted above TV on East wall.
 */
export function getTcEngineeringBlueprintTexture(): THREE.CanvasTexture {
  const key = 'tc-engineering-blueprint-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 560;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Subtle technical CAD grid
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W - 260; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 24);
    ctx.lineTo(gx, H - 24);
    ctx.stroke();
  }
  for (let gy = 40; gy < H - 24; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(24, gy);
    ctx.lineTo(W - 260, gy);
    ctx.stroke();
  }

  // 4 detailed vertical mechanical cross-section shaft / bolt assemblies
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.5;
  for (let s = 0; s < 4; s++) {
    const cx = 128 + s * 168;
    ctx.strokeRect(cx - 28, 72, 56, 360);
    ctx.strokeRect(cx - 46, 128, 92, 64);
    ctx.strokeRect(cx - 40, 260, 80, 96);
    ctx.strokeStyle = '#94a3b8';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, 44);
    ctx.lineTo(cx, 464);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#475569';
  }

  // Right-hand engineering BOM & spec table
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(W - 248, 28, 220, H - 56);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 248, 28, 220, H - 56);
  for (let r = 0; r < 18; r++) {
    ctx.fillStyle = r % 2 === 0 ? '#cbd5e1' : '#94a3b8';
    ctx.fillRect(W - 236, 44 + r * 26, 196, 8);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Royal-blue partition board with 4 white fastener spec sheets above Product Knowledge sample tables.
 */
export function getTcFastenerBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-fastener-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1280;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(14, 14, W - 28, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRODUCT KNOWLEDGE  •  JENIS BAUT, MATERIAL & PROSES PRODUKSI', W / 2, 33);

  const cardW = 282;
  for (let i = 0; i < 4; i++) {
    const x = 32 + i * (cardW + 26);
    const y = 70;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, cardW, 252);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, cardW, 252);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(x + 12, y + 12, cardW - 24, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 14, y + 48, 120, 110);
    ctx.fillStyle = '#64748b';
    for (let l = 0; l < 6; l++) {
      ctx.fillRect(x + 146, y + 52 + l * 18, 122, 6);
    }
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(x + 14, y + 174, cardW - 28, 62);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Crisp white front motorcycle license plate "SAGA HIKARI".
 */
export function getTcSagaPlateTexture(): THREE.CanvasTexture {
  const key = 'tc-saga-plate-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 72px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAGA HIKARI', W / 2, 92);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(14, H - 36, W - 28, 22);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 13px "Inter", sans-serif';
  ctx.fillText('YAMAHA   •   PT SAGA HIKARI TEKINDO SEJATI', W / 2, H - 25);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Vertical "QUALITY CONTROL — Kualitas Adalah Hal Prioritas Utama Kami / TIDAK Menerima Membuat Mengirim PRODUK NG" banner.
 */
export function getTcQualityControlBannerTexture(): THREE.CanvasTexture {
  const key = 'tc-quality-control-banner-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#dbeafe');
  bg.addColorStop(0.5, '#f8fafc');
  bg.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // SHTS small top-left logo box
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 56, 46);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 15px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHTS', 52, 47);

  // Main Title "QUALITY CONTROL"
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 40px "Inter", sans-serif';
  ctx.fillText('QUALITY CONTROL', W / 2, 122);

  // 4 circular quality pillar icons
  const cols = ['#2563eb', '#dc2626', '#16a34a', '#0284c7'];
  cols.forEach((col, i) => {
    const ix = 94 + i * 108;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ix, 194, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix, 194, 12, 0, Math.PI * 2);
    ctx.fill();
  });

  // Tagline
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 24px "Inter", sans-serif';
  ctx.fillText('Kualitas Adalah Hal', W / 2, 272);
  ctx.fillText('Prioritas Utama Kami', W / 2, 308);

  // 3-No Quality Principle Box ("TIDAK Menerima / Membuat / Mengirim PRODUK NG")
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(28, 356, W - 56, 196);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 356, W - 56, 196);

  // Stylized cartoon QC inspector on left
  ctx.fillStyle = '#fcd34d';
  ctx.beginPath();
  ctx.arc(88, 412, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(68, 438, 40, 62);
  ctx.fillStyle = '#334155';
  ctx.fillRect(72, 500, 14, 38);
  ctx.fillRect(92, 500, 14, 38);

  ctx.fillStyle = '#dc2626';
  ctx.font = '900 30px "Inter", sans-serif';
  ctx.fillText('TIDAK', 184, 454);

  ctx.fillStyle = '#1e293b';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('• Menerima', 246, 408);
  ctx.fillText('• Membuat', 246, 454);
  ctx.fillText('• Mengirim', 246, 500);

  ctx.fillStyle = '#dc2626';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRODUK NG', 416, 454);

  // Bottom "BEST QUALITY" royal-blue emblem seal
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(106, 610, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px "Inter", sans-serif';
  ctx.fillText('BEST', 106, 600);
  ctx.fillText('QUALITY', 106, 622);

  // Bottom fastener thumbnails row
  for (let b = 0; b < 4; b++) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(214 + b * 74, 610, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(202 + b * 74, 604, 24, 12);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Royal-blue Quality Inspection Criteria board (6 white OK vs NG defect comparison sheets).
 */
export function getTcNgCriteriaBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-ng-criteria-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1280;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(14, 14, W - 28, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STANDAR INSPEKSI VISUAL  •  KRITERIA OK vs NG PRODUK FASTENER', W / 2, 33);

  const cols = 6;
  const cw = 186;
  const gap = 22;
  for (let i = 0; i < cols; i++) {
    const x = 26 + i * (cw + gap);
    const y = 72;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, cw, 286);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cw, 286);

    // Top OK (green) & NG (red) miniature header pills
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(x + 10, y + 12, 78, 20);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x + 98, y + 12, 78, 20);

    // Photo sample boxes
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 10, y + 42, 78, 96);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + 98, y + 42, 78, 96);

    // Metallic bolt sketch inside sample boxes
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 38, y + 58, 22, 64);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 126, y + 66, 22, 52);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 137, y + 84, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Spec description bars
    ctx.fillStyle = '#64748b';
    for (let l = 0; l < 5; l++) {
      ctx.fillRect(x + 12, y + 158 + l * 22, cw - 24 - (l % 2) * 28, 7);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 3-line overhead blue signboard "AREA MACHINING : / - INSPECTION / - PRODUCTION".
 */
export function getTcMachiningSignTexture(): THREE.CanvasTexture {
  const key = 'tc-machining-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2563eb');
  g.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px "Inter", sans-serif';
  ctx.fillText('AREA MACHINING :', W / 2, 50);
  ctx.font = '800 30px "Inter", sans-serif';
  ctx.fillText('- INSPECTION', W / 2, 106);
  ctx.fillText('- PRODUCTION', W / 2, 152);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Framed dark-slate motivational poster visible on East wall of Area Machining (Photo top-left).
 */
export function getTcMotivationQuoteTexture(): THREE.CanvasTexture {
  const key = 'tc-motivation-quote-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 640;
  const H = 440;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#334155');
  g.addColorStop(0.5, '#64748b');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  // Subtle umbrella & person silhouette in center background
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.beginPath();
  ctx.arc(W / 2, 128, 66, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(W / 2 - 14, 156, 28, 175);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 24px "Inter", sans-serif';
  ctx.fillText('Jika kau tak sanggup menahan', W / 2, 176);
  ctx.fillText('lelahnya belajar,', W / 2, 212);
  ctx.font = '800 25px "Inter", sans-serif';
  ctx.fillText('Maka kau harus sanggup menahan', W / 2, 266);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 28px "Inter", sans-serif';
  ctx.fillText('derita karena KEBODOHAN', W / 2, 306);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Crisp white "C.O.I. — Certificate Of Inspection" framed wall sheet (Photo top-left).
 */
export function getTcCoiNoticeTexture(): THREE.CanvasTexture {
  const key = 'tc-coi-notice-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 54px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C.O.I.', W / 2, 108);

  ctx.fillStyle = '#334155';
  ctx.font = '700 22px "Inter", sans-serif';
  ctx.fillText('Certificate Of Inspection', W / 2, 168);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(48, 212, W - 96, 10);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Royal-blue partition boards for Area Machining ("INSPECTION" vs "PRODUCTION").
 */
export function getTcMachiningBoardTexture(kind: 'inspection' | 'production'): THREE.CanvasTexture {
  const key = `tc-machining-board-${kind}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1280;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(14, 14, W - 28, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    kind === 'inspection'
      ? 'AREA MACHINING — STANDAR INSPEKSI DIMENSI, MICROMETER & KALIBRASI'
      : 'AREA MACHINING — SOP OPERASI PRODUKSI, TOOLING & SETUP PARAMETER',
    W / 2,
    34
  );

  const cols = 5;
  const cw = 228;
  const gap = 22;
  const barCol = kind === 'inspection' ? '#0284c7' : '#16a34a';
  for (let i = 0; i < cols; i++) {
    const x = 26 + i * (cw + gap);
    const y = 74;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, cw, 286);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cw, 286);

    ctx.fillStyle = barCol;
    ctx.fillRect(x + 10, y + 10, cw - 20, 22);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(x + 12, y + 42, cw - 24, 108);
    // Stylized gauge / machining blueprint lines inside diagram box
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 34, y + 66, cw - 68, 56);
    ctx.beginPath();
    ctx.arc(x + cw / 2, y + 94, 20, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    for (let l = 0; l < 5; l++) {
      ctx.fillRect(x + 14, y + 166 + l * 21, cw - 28 - (l % 2) * 34, 7);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Silver-framed white "PARTS HEADING & ROLLING MACHINE" board with 3x5 tooling/sample pockets (North wall of Area Machining).
 */
export function getTcPartsBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-parts-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 896;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  ctx.fillStyle = '#1e293b';
  ctx.font = '900 26px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PART HEADING & ROLLING MACHINE', W / 2, 48);

  const cols = 5;
  const rows = 3;
  const cw = 152;
  const ch = 160;
  const rowBanner = ['#86efac', '#bae6fd', '#fde68a'];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = 34 + col * 168;
      const y = 84 + r * 176;
      ctx.fillStyle = rowBanner[r];
      ctx.fillRect(x, y, cw, 34);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x, y + 34, cw, ch - 34);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);

      // Metallic recessed tooling / bolt sample box
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 18, y + 50, cw - 36, 74);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 34, y + 76, cw - 68, 22);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Simple glowing desktop PC monitor screen for Area Machining workstations.
 */
export function getTcPcScreenTexture(tone: 'amber' | 'light'): THREE.CanvasTexture {
  const key = `tc-pc-screen-${tone}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = tone === 'amber' ? '#d9a441' : '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = tone === 'amber' ? '#1e293b' : '#1d4ed8';
  ctx.fillRect(0, 0, W, 20);
  if (tone === 'light') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(108, 34, 24, 96);
    ctx.fillStyle = '#cbd5e1';
    for (let r = 0; r < 6; r++) {
      ctx.fillRect(18, 36 + r * 16, 76, 8);
      ctx.fillRect(146, 36 + r * 16, 88, 8);
    }
  } else {
    ctx.fillStyle = '#78350f';
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(18, 36 + r * 20, 190 - (r % 2) * 40, 10);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Framed motivational posters mounted on the South face of the center dividing wall beside the Shoe Rack:
 * - 'ilmu': Warm bronze/amber Imam Syafi'i quote "ILMU ITU BUKAN APA YANG DIHAFAL TAPI APA YANG DIMANFAATKAN"
 * - 'einstein': Monochrome dark Albert Einstein quote "Tidak penting untuk menjadi orang yg sukses..."
 */
export function getTcDividerQuotePosterTexture(kind: 'ilmu' | 'einstein'): THREE.CanvasTexture {
  const key = `tc-divider-quote-${kind}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'ilmu') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7c5347');
    g.addColorStop(0.5, '#594a57');
    g.addColorStop(1, '#3b323d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);

    ctx.fillStyle = '#fde68a';
    ctx.font = '900 42px "Inter", sans-serif';
    ctx.fillText('ILMU ITU', W / 2, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 76px "Inter", sans-serif';
    ctx.fillText('BUKAN', W / 2, 176);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '900 58px "Inter", sans-serif';
    ctx.fillText('APA YANG', W / 2, 260);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '900 66px "Inter", sans-serif';
    ctx.fillText('DIHAFAL', W / 2, 344);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 36px "Inter", sans-serif';
    ctx.fillText('TAPI APA YANG', W / 2, 424);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 700 48px Georgia, serif';
    ctx.fillText('Dimanfaatkan', W / 2, 496);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px "Inter", sans-serif';
    ctx.fillText('— Imam Syafi\'i —', W / 2, 574);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(0.55, '#334155');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 26px "Inter", sans-serif';
    ctx.fillText('"Tidak penting untuk', W / 2, 92);
    ctx.fillText('menjadi orang yg sukses,', W / 2, 134);
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 27px "Inter", sans-serif';
    ctx.fillText('tapi jadilah orang yg', W / 2, 182);
    ctx.fillText('bernilai."', W / 2, 222);

    // Stylized monochrome Einstein portrait silhouette at lower-left
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(178, 428, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(178, 444, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(142, 464, 72, 16); // mustache
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(92, 512, 180, 140); // dark sweater

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'italic 700 24px Georgia, serif';
    ctx.fillText('Albert Einstein', 368, 566);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "Inter", sans-serif';
    ctx.fillText('1879 - 1955', 368, 600);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Small white instruction placard on the blue backboard of the Shoe & Sandal Rack.
 */
export function getTcShoeRulePlacardTexture(): THREE.CanvasTexture {
  const key = 'tc-shoe-rule-placard-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 320;
  const H = 220;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 15px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ATURAN PENEMPATAN SANDAL & SEPATU', W / 2, 34);

  const labels = ['SANDAL RUANGAN (ATAS)', 'SEPATU SAFETY (BAWAH)', 'SUSUN RAPI & SEJAJAR'];
  labels.forEach((lbl, i) => {
    const y = 78 + i * 48;
    ctx.fillStyle = i === 0 ? '#64748b' : i === 1 ? '#1e293b' : '#dc2626';
    ctx.beginPath();
    ctx.arc(38, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.strokeRect(62, y - 16, 224, 32);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 14px "Inter", sans-serif';
    ctx.fillText(lbl, 174, y);
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 3-panel framed safety / ergonomics / chemical handling wall chart behind the Plating Line on the East wall.
 */
export function getTcPlatingWallPosterTexture(): THREE.CanvasTexture {
  const key = 'tc-plating-wall-poster-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 896;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Panel 1 (Left): Purple/Grey Chemical & Safety Checklist
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(22, 22, 260, H - 44);
  ctx.fillStyle = '#475569';
  ctx.fillRect(34, 34, 236, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KESELAMATAN KIMIA', 152, 52);
  for (let r = 0; r < 5; r++) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(36, 88 + r * 74, 62, 58);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(110, 98 + r * 74, 150, 10);
    ctx.fillRect(110, 118 + r * 74, 120, 8);
  }

  // Panel 2 (Center): Blue-bordered Body Ergonomics / PPE Diagram
  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(300, 22, 286, H - 44);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 6;
  ctx.strokeRect(300, 22, 286, H - 44);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(312, 34, 262, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('STANDAR APD & ERGONOMI', 443, 52);
  // Human silhouette in center
  ctx.fillStyle = '#e0a988';
  ctx.beginPath();
  ctx.arc(443, 138, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.fillRect(410, 172, 66, 128);
  ctx.fillStyle = '#334155';
  ctx.fillRect(414, 300, 26, 132);
  ctx.fillRect(446, 300, 26, 132);
  // Callout lines
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(318, 124 + i * 76, 72, 34);
    ctx.fillRect(496, 124 + i * 76, 72, 34);
  }

  // Panel 3 (Right): Green/Orange 5R & Chemical Spill Handling
  ctx.fillStyle = '#f0fdf4';
  ctx.fillRect(604, 22, 270, H - 44);
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 6;
  ctx.strokeRect(604, 22, 270, H - 44);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(616, 34, 246, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PENANGANAN LIMBAH & B3', 739, 52);
  for (let r = 0; r < 3; r++) {
    for (let c2 = 0; c2 < 2; c2++) {
      ctx.fillStyle = r === 0 ? '#fde68a' : '#bbf7d0';
      ctx.fillRect(622 + c2 * 120, 92 + r * 126, 108, 106);
      ctx.fillStyle = '#166534';
      ctx.fillRect(632 + c2 * 120, 104 + r * 126, 88, 14);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(632 + c2 * 120, 132 + r * 126, 78, 8);
      ctx.fillRect(632 + c2 * 120, 152 + r * 126, 64, 8);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tileable transparent white diamond expanded-metal wire mesh for the Robot Cell safety fence.
 */
export function getTcWireMeshTexture(repeatX = 6, repeatY = 4): THREE.CanvasTexture {
  const key = `tc-wire-mesh-${repeatX}x${repeatY}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, S, S);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 11;
  ctx.lineCap = 'square';

  ctx.beginPath();
  ctx.moveTo(0, S / 2);
  ctx.lineTo(S / 2, 0);
  ctx.lineTo(S, S / 2);
  ctx.lineTo(S / 2, S);
  ctx.closePath();
  ctx.stroke();

  const tex = finalizeTexture(c, repeatX, repeatY, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Industrial dark touchscreen HMI display for the Robot Cell pedestal operator console.
 */
export function getTcRobotHmiTexture(): THREE.CanvasTexture {
  const key = 'tc-robot-hmi-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(22, 22, W - 44, H - 86);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 86);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(26, 26, W - 52, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROBOT CELL HMI  •  AUTO CYCLE READY', 38, 43);

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(38, 76, 132, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SERVO ON', 104, 93);

  const joints = ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'];
  joints.forEach((j, i) => {
    const y = 128 + i * 28;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(j, 42, y);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(74, y - 8, 176, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(74, y - 8, 60 + ((i * 29) % 100), 16);
  });

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(280, 76, 192, 210);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CYCLE: 14.2 s', 376, 118);
  ctx.fillStyle = '#22c55e';
  ctx.fillText('CONVEYOR: OK', 376, 154);
  ctx.fillStyle = '#facc15';
  ctx.fillText('INTERLOCK: SAFE', 376, 190);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('OUTPUT: 482 PCS', 376, 226);

  for (let k = 0; k < 10; k++) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(28 + k * 46, H - 48, 36, 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 11px monospace';
    ctx.fillText(`F${k + 1}`, 46 + k * 46, H - 34);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Crimson-red steel plinth side skirt with subtle white "DENSO" lettering (Photo 1 foreground).
 */
export function getTcDensoSkirtTexture(): THREE.CanvasTexture {
  const key = 'tc-denso-skirt-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 96;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#8b1a1a';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 44px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DENSO', W / 2, H / 2 + 2);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * White laminated SOP / cycle sheet clipped onto the South-West upper glass pane of the Robot Cell fence.
 */
export function getTcRobotSopSheetTexture(): THREE.CanvasTexture {
  const key = 'tc-robot-sop-sheet-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(16, 16, W - 32, 24);
  ctx.fillStyle = '#cbd5e1';
  for (let r = 0; r < 5; r++) {
    ctx.fillRect(18, 54 + r * 24, W - 36, 12);
  }
  ctx.fillStyle = '#475569';
  ctx.fillRect(18, 184, 104, 72);
  ctx.fillRect(136, 184, 104, 72);
  ctx.fillRect(254, 184, 104, 72);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Royal-blue gallery / information boards wrapped around the North-East corner beside the Big TV:
 * - 'activity': "Training Activity" 4x4 grid of white-framed training photos
 * - 'about': "About SAGA Wish Key" 4x6 grid of org diagrams, charts & facility photos
 */
export function getTcBlueGalleryBoardTexture(kind: 'activity' | 'about'): THREE.CanvasTexture {
  const key = `tc-blue-gallery-${kind}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const isWide = kind === 'about';
  const W = isWide ? 1280 : 768;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Top gold/yellow title header strip
  const pillW = isWide ? 460 : 280;
  ctx.fillStyle = '#eab308';
  ctx.fillRect((W - pillW) / 2, 14, pillW, 38);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isWide ? 'About SAGA Wish Key' : 'Training Activity', W / 2, 33);

  const cols = isWide ? 6 : 4;
  const rows = 4;
  const padX = 22;
  const gapX = 14;
  const gapY = 14;
  const cw = (W - padX * 2 - gapX * (cols - 1)) / cols;
  const ch = (H - 72 - 22 - gapY * (rows - 1)) / rows;
  const tintPalette = ['#38bdf8', '#22c55e', '#f59e0b', '#6366f1', '#ec4899', '#14b8a6'];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = padX + col * (cw + gapX);
      const y = 68 + r * (ch + gapY);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);

      // Mini blue header bar on each card
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(x + 6, y + 6, cw - 12, 14);

      if (isWide && r < 2 && col >= 1 && col <= 3) {
        // Stylized colorful infographic / pie / flowchart diagram
        ctx.fillStyle = tintPalette[(r * 3 + col) % tintPalette.length];
        ctx.beginPath();
        ctx.arc(x + cw / 2, y + ch * 0.56, Math.min(cw, ch) * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 12, y + ch - 18, cw - 24, 7);
      } else {
        // Photo thumbnail block + caption bar
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + 8, y + 26, cw - 16, ch - 48);
        ctx.fillStyle = tintPalette[(r + col) % tintPalette.length];
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x + 8, y + 26, cw - 16, ch - 48);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 10, y + ch - 16, cw - 20, 7);
      }
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Interactive welcome presentation screen when the user clicks the Big TV beside the center door.
 */
export function getTcBigTvWelcomeTexture(): THREE.CanvasTexture {
  const key = 'tc-big-tv-welcome-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 576;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#0f172a');
  g.addColorStop(0.5, '#1e3a8a');
  g.addColorStop(1, '#065f46');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 28px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WELCOME TO TRAINING CENTER', W / 2, 148);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px "Inter", sans-serif';
  ctx.fillText('PT SAGA HIKARI TEKINDO SEJATI', W / 2, 242);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'italic 700 38px Georgia, serif';
  ctx.fillText('Saga Wish Key — Fundamental & Skill Dojo', W / 2, 336);

  const pills = ['SAFETY FIRST', 'BASIC MENTALITY', 'PRODUCT KNOWLEDGE', 'QUALITY AWARENESS', 'MACHINING'];
  pills.forEach((lbl, i) => {
    const px = 112 + i * 200;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(px - 86, 424, 172, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px "Inter", sans-serif';
    ctx.fillText(lbl, px, 445);
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Wall charts above Post Kanban in Simulator Warehouse Wire:
 * - 'fifo': "STANDAR FIFO LABEL WIRE" (12 monthly Jan-Dec color swatches)
 * - 'identity': "LABEL IDENTITAS WIRE" (multi-column wire material grade color-band table)
 */
export function getTcWireStandardChartTexture(kind: 'fifo' | 'identity'): THREE.CanvasTexture {
  const key = `tc-wire-std-chart-${kind}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 640;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'fifo' ? 'STANDAR FIFO LABEL WIRE' : 'LABEL IDENTITAS WIRE', W / 2, 34);

  if (kind === 'fifo') {
    const months = [
      { m: 'Jan', col: '#dc2626' },
      { m: 'Feb', col: '#2563eb' },
      { m: 'Mar', col: '#ea580c' },
      { m: 'Apr', col: '#16a34a' },
      { m: 'Mei', col: '#1e3a8a' },
      { m: 'Jun', col: '#b91c1c' },
      { m: 'Jul', col: '#1d4ed8' },
      { m: 'Ags', col: '#ef4444' },
      { m: 'Sep', col: '#15803d' },
      { m: 'Okt', col: '#334155' },
      { m: 'Nov', col: '#78350f' },
      { m: 'Des', col: '#94a3b8' },
    ];
    months.forEach((it, idx) => {
      const col = Math.floor(idx / 4);
      const row = idx % 4;
      const x = 32 + col * 200;
      const y = 66 + row * 106;
      ctx.fillStyle = it.col;
      ctx.fillRect(x, y, 108, 86);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 108, 86);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 22px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(it.m, x + 122, y + 43);
    });
  } else {
    const bandCols = ['#2563eb', '#16a34a', '#ea580c', '#eab308', '#dc2626', '#7c3aed', '#0284c7', '#475569'];
    for (let col = 0; col < 3; col++) {
      for (let r = 0; r < 6; r++) {
        const x = 34 + col * 198;
        const y = 70 + r * 68;
        ctx.fillStyle = bandCols[(col * 3 + r) % bandCols.length];
        ctx.fillRect(x, y, 42, 48);
        ctx.fillStyle = bandCols[(col * 3 + r + 2) % bandCols.length];
        ctx.fillRect(x + 42, y, 42, 48);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 84, 48);
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 17px "Inter", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${10 + (r + col) * 4}A`, x + 98, y + 24);
      }
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Grey industrial Electrical Distribution Panel "MDP 2-2 P3" with pilot lamps, meters & HV triangle.
 */
export function getTcMdpPanelTexture(): THREE.CanvasTexture {
  const key = 'tc-mdp-panel-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#cbd5c9';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = '#1e293b';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MDP 2 - 2 P3', W / 2, 38);

  // 3 pilot indicator lamps (Red, Amber, Green)
  const lamps = ['#ef4444', '#f59e0b', '#22c55e'];
  lamps.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(96 + i * 96, 86, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.stroke();
  });

  // 3 square analog ammeter/voltmeter gauges
  for (let i = 0; i < 3; i++) {
    const gx = 54 + i * 96;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(gx, 126, 78, 72);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, 126, 78, 72);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx + 39, 184, 28, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Selector switch + small meter
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(166, 224, 52, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(246, 224, 78, 66);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(246, 224, 78, 66);

  // Large yellow High-Voltage Warning Triangle
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(W / 2, 326);
  ctx.lineTo(W / 2 - 74, 456);
  ctx.lineTo(W / 2 + 74, 456);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Lightning bolt inside triangle
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(W / 2 + 8, 356);
  ctx.lineTo(W / 2 - 18, 404);
  ctx.lineTo(W / 2 + 2, 404);
  ctx.lineTo(W / 2 - 10, 444);
  ctx.lineTo(W / 2 + 22, 392);
  ctx.lineTo(W / 2 + 2, 392);
  ctx.closePath();
  ctx.fill();

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Combined "POST KANBAN" + "Simulator Warehouse Wire" royal-blue board texture (matching Photo!).
 */
export function getTcPostKanbanBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-post-kanban-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Left half: POST KANBAN header + 3 Kanban chute lane titles
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(156, 28, 224, 52);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px "Inter", sans-serif';
  ctx.fillText('POST KANBAN', 268, 54);

  // Chute 1: IN | HEADING (green) | OUT
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(28, 128, 510, 68);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(36, 138, 66, 48);
  ctx.fillRect(466, 138, 66, 48);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(152, 136, 260, 52);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 24px "Inter", sans-serif';
  ctx.fillText('IN', 69, 162);
  ctx.fillText('HEADING', 282, 162);
  ctx.fillText('OUT', 499, 162);

  // Chute 2: IN | ABNORMALITY (red) | OUT
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(28, 264, 510, 68);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(36, 274, 66, 48);
  ctx.fillRect(466, 274, 66, 48);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(142, 272, 280, 52);
  ctx.fillStyle = '#0f172a';
  ctx.fillText('IN', 69, 298);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ABNORMALITY', 282, 298);
  ctx.fillStyle = '#0f172a';
  ctx.fillText('OUT', 499, 298);

  // Chute 3 (slanted bottom return): OUT | KOTAK KANBAN KOSONG | IN
  ctx.save();
  ctx.translate(284, 480);
  ctx.rotate(-0.22);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(-256, -34, 512, 68);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-248, -24, 66, 48);
  ctx.fillRect(182, -24, 66, 48);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-140, -22, 280, 44);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.fillText('OUT', -215, 0);
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillText('KOTAK KANBAN KOSONG', 0, 0);
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.fillText('IN', 215, 0);
  ctx.restore();

  // Right half: Simulator Warehouse Wire + 2 white SOP instruction sheets
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(674, 34, 210, 148);
  ctx.fillStyle = '#1e293b';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.fillText('Simulator', 779, 88);
  ctx.fillText('Warehouse Wire', 779, 122);

  for (let i = 0; i < 2; i++) {
    const sx = 576 + i * 212;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, 214, 194, 168);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(sx + 10, 224, 174, 20);
    ctx.fillStyle = '#cbd5e1';
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(sx + 12, 258 + r * 22, 170 - (r % 2) * 32, 8);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Royal-blue "Simulator Warehouse Tool" checklist boards (2 vertical stands along West corner wall).
 */
export function getTcWarehouseToolBoardTexture(idx: 1 | 2): THREE.CanvasTexture {
  const key = `tc-warehouse-tool-board-${idx}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 420;
  const H = 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  if (idx === 1) {
    // 2x2 grid of crisp white checklist pockets
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 2; col++) {
        const x = 24 + col * 192;
        const y = 42 + r * 268;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, y, 180, 242);
        ctx.fillStyle = '#64748b';
        for (let l = 0; l < 8; l++) {
          ctx.fillRect(x + 12, y + 26 + l * 24, 156 - (l % 2) * 28, 7);
        }
      }
    }
  } else {
    // Mixed white, pale-green & yellow tool control sheets (Photo right!)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(24, 42, 180, 176);
    ctx.fillRect(216, 42, 180, 212);
    ctx.fillStyle = '#bbf7d0';
    ctx.fillRect(24, 234, 154, 168);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(190, 272, 206, 152);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(24, 420, 168, 220);
    ctx.fillRect(204, 440, 192, 200);
    ctx.fillStyle = '#64748b';
    for (let l = 0; l < 6; l++) {
      ctx.fillRect(36, 444 + l * 28, 140, 7);
      ctx.fillRect(218, 464 + l * 26, 164, 7);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Small crisp label placard texture for FIFO Wire signs, floor staging labels & wall notices.
 */
export function getTcSmallLabelTexture(
  line1: string,
  line2 = '',
  bg = '#f8fafc',
  fg = '#1e3a8a',
  border = '#1d4ed8'
): THREE.CanvasTexture {
  const key = `tc-small-lbl-${line1}-${line2}-${bg}-${fg}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (line2) {
    ctx.font = '900 40px "Inter", sans-serif';
    ctx.fillText(line1, W / 2, H * 0.36);
    ctx.font = '800 32px "Inter", sans-serif';
    ctx.fillText(line2, W / 2, H * 0.7);
  } else {
    ctx.font = '900 34px "Inter", sans-serif';
    ctx.fillText(line1, W / 2, H / 2);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 3 Dark-Charcoal Heat Treatment Electrical Control Cabinet faces (matching Photo 1!):
 * - 1 (Left): Zone indicator lights (green/red) & meters
 * - 2 (Center): QUENCHING cabinet (2 meters, BAHAYA HV sign, PID, SHTS badge)
 * - 3 (Right): TEMPERING / TEMPERATURE WASHER cabinet (4 meters, twin PID panel, start/stop)
 */
export function getTcHeatTreatPanelTexture(cab: 1 | 2 | 3): THREE.CanvasTexture {
  const key = `tc-ht-panel-${cab}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 820;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Matte charcoal cabinet face
  ctx.fillStyle = '#3f4547';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1f2426';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  const drawMeter = (mx: number, my: number) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(mx, my, 68, 66);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.strokeRect(mx, my, 68, 66);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx + 34, my + 52, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(mx + 34, my + 52);
    ctx.lineTo(mx + 46, my + 24);
    ctx.stroke();
  };

  const drawDangerSign = (dx: number, dy: number, dw = 92, dh = 136) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(dx, dy, dw, dh);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.strokeRect(dx, dy, dw, dh);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(dx + 4, dy + 4, dw - 8, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BAHAYA', dx + dw / 2, dy + 15);
    // Yellow lightning triangle
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(dx + dw / 2, dy + 36);
    ctx.lineTo(dx + 14, dy + 102);
    ctx.lineTo(dx + dw - 14, dy + 102);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 9px "Inter", sans-serif';
    ctx.fillText('LISTRIK TEG. TINGGI', dx + dw / 2, dy + 120);
  };

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (cab === 1) {
    drawMeter(352, 84);
    drawDangerSign(364, 248, 86, 128);
    // Upper pilot clusters
    ctx.fillStyle = '#18181b';
    ctx.fillRect(68, 134, 248, 220);
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = r === 0 ? '#22c55e' : '#ef4444';
        ctx.beginPath();
        ctx.arc(104 + i * 56, 178 + r * 92, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Lower multi-lamp indicator bank
    ctx.fillStyle = '#18181b';
    ctx.fillRect(68, 412, 332, 128);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(102 + i * 52, 452, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(102 + i * 52, 502, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cab === 2) {
    // Yellow QUENCHING header tag
    ctx.fillStyle = '#facc15';
    ctx.fillRect(192, 24, 128, 34);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 18px "Inter", sans-serif';
    ctx.fillText('QUENCHING', 256, 41);

    drawMeter(116, 86);
    drawMeter(296, 86);
    drawDangerSign(204, 186, 104, 146);

    // Digital controller + SHTS badge
    ctx.fillStyle = '#18181b';
    ctx.fillRect(92, 376, 108, 96);
    ctx.fillStyle = '#22c55e';
    ctx.font = '800 26px monospace';
    ctx.fillText('850', 146, 414);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('850', 146, 448);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(238, 384, 198, 92);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4;
    ctx.strokeRect(238, 384, 198, 92);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 22px "Inter", sans-serif';
    ctx.fillText('SHTS • QC', 337, 430);

    // Pushbuttons
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(146, 524, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(146, 574, 18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Yellow TEMPERING header tag
    ctx.fillStyle = '#facc15';
    ctx.fillRect(184, 24, 144, 36);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 19px "Inter", sans-serif';
    ctx.fillText('TEMPERING', 256, 42);

    // 4 analog meters across top
    for (let i = 0; i < 4; i++) {
      drawMeter(46 + i * 116, 86);
    }
    drawDangerSign(46, 196, 94, 142);

    // Twin black-bezel digital PID panel under yellow TEMPERATURE WASHER label
    ctx.fillStyle = '#18181b';
    ctx.fillRect(164, 194, 212, 336);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(166, 250, 208, 34);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 15px "Inter", sans-serif';
    ctx.fillText('TEMPERATURE WASHER', 270, 267);

    // Twin PID readouts + green/red buttons
    for (const px of [184, 282]) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px, 304, 78, 86);
      ctx.fillStyle = '#22c55e';
      ctx.font = '800 22px monospace';
      ctx.fillText('420', px + 39, 334);
      ctx.fillStyle = '#f97316';
      ctx.fillText('420', px + 39, 368);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(px + 39, 434, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(px + 39, 488, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left twin amber lamps & right third PID display
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(92, 412, 16, 0, Math.PI * 2);
    ctx.arc(92, 464, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(398, 412, 82, 88);
    ctx.fillStyle = '#22c55e';
    ctx.font = '800 22px monospace';
    ctx.fillText('185', 439, 444);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('185', 439, 476);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(439, 540, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(439, 590, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 3-Bay Heat Treatment Furnace Fascia (Black upper zone band with 3 white zone tags + golden-yellow
 * perforated heat guard divided into 3 ventilation slot grids with nameplate & corner badge).
 */
export function getTcYellowPerforatedTexture(variant: 'quenching' | 'tempering' = 'quenching'): THREE.CanvasTexture {
  const key = `tc-yellow-perforated-${variant}-v2`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 768;
  const H = 420;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // 1. TOP BLACK UPPER ZONE FASCIA (y: 0 .. 104) with 3 vertical heating bays & silver divider seams
  ctx.fillStyle = '#1f2428';
  ctx.fillRect(0, 0, W, 104);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(W / 3 - 4, 0, 8, 104);
  ctx.fillRect((2 * W) / 3 - 4, 0, 8, 104);

  // 3 crisp white zone plaques ("ZONE 3", "ZONE 2", "ZONE 1" flowing right-to-left like photo!)
  const zoneLabels = variant === 'quenching' ? ['ZONE 3', 'ZONE 2', 'ZONE 1'] : ['TEMP 3', 'TEMP 2', 'TEMP 1'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  zoneLabels.forEach((lbl, idx) => {
    const cx = (idx + 0.5) * (W / 3);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 56, 36, 112, 36);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 56, 36, 112, 36);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.fillText(lbl, cx, 55);
  });

  // 2. LOWER GOLDEN-YELLOW PERFORATED SAFETY COVER (y: 104 .. 420)
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 104, W, H - 104);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 108, W - 8, H - 112);

  // Center-top white machine nameplate + tiny teal flow arrow (matching photo!)
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.moveTo(278, 128);
  ctx.lineTo(298, 117);
  ctx.lineTo(298, 123);
  ctx.lineTo(318, 123);
  ctx.lineTo(318, 133);
  ctx.lineTo(298, 133);
  ctx.lineTo(298, 139);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(326, 114, 174, 28);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 14px "Inter", sans-serif';
  ctx.fillText(variant === 'quenching' ? 'FURNACE QUENCHING' : 'FURNACE TEMPERING', 413, 129);

  // Small white corner caution badge on top-right of yellow guard
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(W - 62, 114, 42, 30);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(W - 56, 120, 14, 18);

  // 3 distinct rectangular panels of dark rounded ventilation slots (matching photo's 3-panel rhythm!)
  ctx.fillStyle = '#292524';
  for (let panel = 0; panel < 3; panel++) {
    const px0 = 26 + panel * 246;
    for (let r = 0; r < 6; r++) {
      for (let col = 0; col < 9; col++) {
        drawRoundedRect(ctx, px0 + col * 24, 158 + r * 39, 13, 10, 4);
        ctx.fill();
      }
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Framed Indonesian motivational wall posters visible in Heat Treatment area (Photos 1 & 2):
 * - 'bangga': "BANGGA TAPI JANGAN SOMBONG • BEKERJA KERAS"
 * - 'malas': Hazard-bordered "ORANG BODOH TIDAK ADA, YANG ADA ORANG MALAS"
 * - 'sabar': "SABAR ITU ILMU TINGKAT TINGGI..."
 */
export function getTcHeatTreatPosterTexture(kind: 'bangga' | 'malas' | 'sabar'): THREE.CanvasTexture {
  const key = `tc-ht-poster-${kind}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = kind === 'sabar' ? 640 : 420;
  const H = kind === 'sabar' ? 420 : 580;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'bangga') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 72px "Inter", sans-serif';
    ctx.fillText('BANGGA', W / 2, 118);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(36, 178, W - 72, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px "Inter", sans-serif';
    ctx.fillText('TAPI JANGAN SOMBONG', W / 2, 202);
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 68px "Inter", sans-serif';
    ctx.fillText('BEKERJA', W / 2, 326);
    ctx.font = '900 84px "Inter", sans-serif';
    ctx.fillText('KERAS', W / 2, 434);
  } else if (kind === 'malas') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    // Yellow-black hazard border
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, W - 22, H - 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 36px "Inter", sans-serif';
    ctx.fillText('ORANG BODOH', W / 2, 134);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillText('TIDAK ADA', W / 2, 224);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Inter", sans-serif';
    ctx.fillText('YANG ADA', W / 2, 328);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillText('ORANG MALAS', W / 2, 424);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#c2b280');
    g.addColorStop(1, '#78716c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Inter", sans-serif';
    ctx.fillText('SABAR ITU ILMU TINGKAT TINGGI', W / 2, 128);
    ctx.font = '700 24px "Inter", sans-serif';
    ctx.fillText('BELAJARNYA SETIAP HARI', W / 2, 198);
    ctx.fillText('LATIHANNYA SETIAP SAAT', W / 2, 254);
    ctx.fillStyle = '#fde047';
    ctx.font = '800 24px "Inter", sans-serif';
    ctx.fillText('UJIANNYA SERING MENDADAK', W / 2, 318);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Side cheek graphic for the Heat Treatment "DUMP FEEDER" module (Photo 2 right):
 * white "DUMP FEEDER" label + SHTS hexagon & circular badge + teal-green flow arrow ("Flow Proses Material").
 */
export function getTcDumpFeederPlateTexture(): THREE.CanvasTexture {
  const key = 'tc-dump-feeder-plate-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#3b4144';
  ctx.fillRect(0, 0, W, H);

  // Top white "DUMP FEEDER" nameplate
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(96, 48, 320, 64);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(96, 48, 320, 64);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 30px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DUMP FEEDER', 256, 80);

  // Twin emblem plate (SHTS hexagon left + blue/white circular dojo emblem right)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(88, 134, 336, 128);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = 172 + Math.cos(a) * 44;
    const py = 198 + Math.sin(a) * 44;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 20px "Inter", sans-serif';
  ctx.fillText('SHTS', 172, 200);

  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(336, 198, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px "Inter", sans-serif';
  ctx.fillText('HT DOJO', 336, 200);

  // Teal-green left-pointing flow arrow + white "Flow Proses Material" caption
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.moveTo(92, 334);
  ctx.lineTo(154, 294);
  ctx.lineTo(154, 316);
  ctx.lineTo(246, 316);
  ctx.lineTo(246, 352);
  ctx.lineTo(154, 352);
  ctx.lineTo(154, 374);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(264, 314, 178, 40);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 15px "Inter", sans-serif';
  ctx.fillText('Flow Proses Material', 353, 334);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Crisp white rectangular machine-name sticker or teal-green directional flow arrow for Heat Treatment modules.
 */
export function getTcHtTagTexture(text: string, isArrow = false): THREE.CanvasTexture {
  const key = `tc-ht-tag-${text}-${isArrow}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 384;
  const H = 112;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  if (isArrow) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#2dd4bf';
    ctx.beginPath();
    ctx.moveTo(26, H / 2);
    ctx.lineTo(148, 12);
    ctx.lineTo(148, 38);
    ctx.lineTo(356, 38);
    ctx.lineTo(356, H - 38);
    ctx.lineTo(148, H - 38);
    ctx.lineTo(148, H - 12);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H / 2 + 2);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Pedestrian floor stencil decal for the East-West side-door walkway corridor in Ruang Training Mesin:
 * crisp white walking-person pictogram + directional chevron arrows + "JALUR PEJALAN KAKI — PINTU SAMPING".
 */
export function getTcSideWalkwayStencilTexture(): THREE.CanvasTexture {
  const key = 'tc-side-walkway-stencil-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  // Subtle green-bordered pedestrian lane pill background
  ctx.fillStyle = 'rgba(21, 128, 61, 0.88)';
  drawRoundedRect(ctx, 24, 34, W - 48, H - 68, 28);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, 24, 34, W - 48, H - 68, 28);
  ctx.stroke();

  // Double bright-yellow chevron arrows pointing LEFT (West, toward side door!)
  ctx.fillStyle = '#facc15';
  for (const ax of [74, 152]) {
    ctx.beginPath();
    ctx.moveTo(ax, H / 2);
    ctx.lineTo(ax + 54, 92);
    ctx.lineTo(ax + 86, 92);
    ctx.lineTo(ax + 34, H / 2);
    ctx.lineTo(ax + 86, H - 92);
    ctx.lineTo(ax + 54, H - 92);
    ctx.closePath();
    ctx.fill();
  }

  // White pedestrian walking pictogram inside circular safety emblem
  const px = 316;
  const py = H / 2;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(px, py, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  // Head
  ctx.beginPath();
  ctx.arc(px - 4, py - 34, 13, 0, Math.PI * 2);
  ctx.fill();
  // Torso & striding limbs
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(px - 4, py - 18);
  ctx.lineTo(px + 2, py + 12);
  ctx.moveTo(px - 2, py - 10);
  ctx.lineTo(px - 24, py + 8);
  ctx.moveTo(px - 2, py - 10);
  ctx.lineTo(px + 24, py + 4);
  ctx.moveTo(px + 2, py + 12);
  ctx.lineTo(px - 20, py + 44);
  ctx.moveTo(px + 2, py + 12);
  ctx.lineTo(px + 24, py + 42);
  ctx.stroke();

  // Bold industrial walkway typography
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Inter", sans-serif';
  ctx.fillText('JALUR PEJALAN KAKI', 416, 128);
  ctx.fillStyle = '#fde047';
  ctx.font = '800 32px "Inter", sans-serif';
  ctx.fillText('ARAH PINTU SAMPING', 416, 196);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Crisp white-and-red "AWAS KACA !!!" safety sticker centered on the West sliding glass side door
 * (matching factory photo behind the 3 Heat Treatment control cabinets).
 */
export function getTcAwasKacaStickerTexture(): THREE.CanvasTexture {
  const key = 'tc-awas-kaca-sticker-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.fillStyle = '#dc2626';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Inter", sans-serif';
  ctx.fillText('AWAS', W / 2, 92);
  ctx.font = '900 46px "Inter", sans-serif';
  ctx.fillText('KACA !!!', W / 2, 166);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Cyan EDM "SF-230" tank side decal with red/yellow/green safety warning pictograms (Photo 2!).
 */
export function getTcEdmTankDecalTexture(): THREE.CanvasTexture {
  const key = 'tc-edm-tank-decal-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 192;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(0, 0, W, H);

  // Crisp dark-navy "SF-230" model marking
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 46px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SF-230', 26, 62);

  // White safety caution placard on right half (matching Photo 2!)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(210, 26, 276, 134);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(210, 26, 276, 134);

  // Red warning header bar
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(220, 36, 256, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARNING — HIGH VOLTAGE / OIL', 348, 48);

  // 3 circular/triangular caution pictograms (No Fire, Electric Shock, Safety Check)
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(262, 108, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(244, 90);
  ctx.lineTo(280, 126);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(348, 76);
  ctx.lineTo(380, 134);
  ctx.lineTo(316, 134);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(408, 82, 54, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px "Inter", sans-serif';
  ctx.fillText('OK', 435, 109);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Dark industrial EDM electrical cabinet control face with twin analog meters & rows of glowing buttons (Photo 2!).
 */
export function getTcEdmControlPanelTexture(): THREE.CanvasTexture {
  const key = 'tc-edm-ctrl-panel-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Top twin analog ammeter / voltmeter gauges
  for (const gx of [78, 178]) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(gx - 34, 34, 68, 56);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx - 34, 34, 68, 56);
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(gx, 78, 22, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(gx, 78);
    ctx.lineTo(gx + 10, 52);
    ctx.stroke();
  }

  // Digital pulse-rate LED blocks
  ctx.fillStyle = '#090d16';
  ctx.fillRect(32, 112, 192, 54);
  ctx.fillStyle = '#22c55e';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('24.0A   0.18', 128, 139);

  // Matrix of amber, red, green & white illuminated EDM control buttons
  const rowCols = ['#f59e0b', '#22c55e', '#ef4444', '#38bdf8', '#f59e0b', '#22c55e'];
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 4; col++) {
      const bx = 54 + col * 48;
      const by = 202 + r * 44;
      ctx.fillStyle = '#334155';
      ctx.fillRect(bx - 14, by - 11, 28, 22);
      ctx.fillStyle = (r + col) % 3 === 0 ? rowCols[r] : '#64748b';
      ctx.fillRect(bx - 10, by - 7, 20, 14);
    }
  }

  // Lower rotary power selector & E-stop
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(178, 466, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(178, 466, 13, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 3-Axis Digital Readout (DRO) box mounted on the side arm of the Cyan EDM SF-230 machine (Photo 2!).
 */
export function getTcEdmDroTexture(): THREE.CanvasTexture {
  const key = 'tc-edm-dro-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 320;
  const H = 224;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // 3 dark LED windows (X, Y, Z coordinates)
  const vals = ['X   012.450', 'Y  -008.200', 'Z   045.000'];
  vals.forEach((v, i) => {
    const ry = 24 + i * 54;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(18, ry, 188, 40);
    ctx.fillStyle = '#22c55e';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(v, 28, ry + 21);
  });

  // Right turquoise numeric keypad grid
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillStyle = r === 3 && col === 2 ? '#22c55e' : '#06b6d4';
      ctx.fillRect(220 + col * 28, 28 + r * 36, 22, 26);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 6-Panel (2x3) Blue-Framed Black-and-White Workplace Safety / 5S Comic Strip Poster mounted on the
 * white South wall behind the Green Orange-Flywheel Machine (Photo 3!).
 */
export function getTcComicSafetyPosterTexture(): THREE.CanvasTexture {
  const key = 'tc-comic-safety-poster-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 768;
  const H = 560;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal-blue backing board
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(0, 0, W, H);

  const titles = [
    '1. Cek Kondisi Mesin',
    '2. Fokus Saat Kerja',
    '3. Gunakan APD Lengkap',
    '4. Jaga Area Tetap 5R',
    '5. Laporkan Abnormal',
    '6. Ingat Zero Accident!',
  ];

  const pad = 16;
  const cellW = (W - pad * 4) / 3;
  const cellH = (H - pad * 3) / 2;

  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 3; col++) {
      const idx = r * 3 + col;
      const x = pad + col * (cellW + pad);
      const y = pad + r * (cellH + pad);

      // Crisp white comic panel card
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 4, y + 4, cellW - 8, cellH - 8);

      // Top light-blue caption strip
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(x + 6, y + 6, cellW - 12, 30);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 13px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(titles[idx], x + cellW / 2, y + 21);

      // Simple crisp black-line manga/comic character sketches & speech bubbles (matching Photo 3!)
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.4;
      for (let sub = 0; sub < 2; sub++) {
        const sx = x + 18 + sub * (cellW / 2 - 12);
        const sy = y + 46;
        const sw = cellW / 2 - 22;
        const sh = cellH - 64;
        ctx.strokeRect(sx, sy, sw, sh);
        // Speech bubble oval
        ctx.beginPath();
        ctx.ellipse(sx + sw * 0.56, sy + 28, sw * 0.34, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Little sketched worker head & shoulders
        ctx.beginPath();
        ctx.arc(sx + sw * 0.38, sy + sh - 52, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx + sw * 0.38, sy + sh - 12, 22, Math.PI, 0);
        ctx.stroke();
        // Text scribbles inside bubble
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx + sw * 0.36, sy + 24, sw * 0.4, 3);
        ctx.fillRect(sx + sw * 0.4, sy + 30, sw * 0.3, 3);
      }
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Twin-wing Royal-Blue Industrial Kaizen & Training Activity Display Board standing in front of
 * the Plating Machine facing the center walkway (exact layout matching uploaded photo):
 * - 'left' (North wing): Full-height A1 SHTS Kaizen Proposal sheet on far left + 3x4 photo gallery grid
 * - 'right' (South wing): 4x5 photo gallery grid on left + Full-height A1 SHTS Process Innovation sheet on far right
 */
export function getTcPlatingKaizenBoardTexture(wing: 'left' | 'right'): THREE.CanvasTexture {
  const key = `tc-plating-kaizen-board-${wing}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 480;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1856bd');
  bg.addColorStop(1, '#12429c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const drawA1KaizenSheet = (sx: number, sy: number, sw: number, sh: number, panelNo: string) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx, sy, sw, sh);

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sx + 6, sy + 6, sw - 12, 34);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(sx + 92, sy + 10, sw - 118, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PT SAGA HIKARI TEKNINDO SEJATI', sx + 92 + (sw - 118) / 2, sy + 21);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 11px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`No. ${panelNo}`, sx + 12, sy + 22);

    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(sx + 6, sy + 44, sw - 12, 32);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 10px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PROCESS INNOVATION — KAIZEN PROPOSAL', sx + sw / 2, sy + 56);
    ctx.font = '600 8.5px "Inter", sans-serif';
    ctx.fillText('Productivity Up • Cost Reduction • Quality Improvement', sx + sw / 2, sy + 69);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 5; r++) {
      const ry = sy + 82 + r * 22;
      ctx.strokeRect(sx + 8, ry, sw - 16, 22);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx + 14, ry + 7, 56, 4);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(sx + 86, ry + 7, sw - 110, 4);
      ctx.fillRect(sx + 86, ry + 14, sw - 140, 3);
    }

    const colY = sy + 200;
    const colW = (sw - 24) / 2;
    for (let col = 0; col < 2; col++) {
      const cx = sx + 8 + col * (colW + 8);
      ctx.fillStyle = col === 0 ? '#cbd5e1' : '#bfdbfe';
      ctx.fillRect(cx, colY, colW, 18);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 9px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(col === 0 ? 'Current Process' : 'Proposed Process', cx + colW / 2, colY + 9);

      ctx.fillStyle = col === 0 ? '#475569' : '#334155';
      ctx.fillRect(cx + 4, colY + 22, colW - 8, 52);
      ctx.fillStyle = col === 0 ? '#94a3b8' : '#38bdf8';
      ctx.fillRect(cx + 12, colY + 32, colW * 0.45, 28);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx + colW * 0.62, colY + 36, colW * 0.25, 24);

      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(cx + 4, colY + 78, colW - 8, 66);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(cx + 4, colY + 78, colW - 8, 66);
      ctx.fillStyle = col === 0 ? '#f87171' : '#34d399';
      ctx.fillRect(cx + 16, colY + (col === 0 ? 92 : 112), 26, col === 0 ? 46 : 26);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx + 52, colY + (col === 0 ? 104 : 118), 26, col === 0 ? 34 : 20);
    }

    for (let r = 0; r < 3; r++) {
      const ry = sy + 354 + r * 26;
      ctx.fillStyle = r === 0 ? '#f1f5f9' : '#ffffff';
      ctx.fillRect(sx + 8, ry, sw - 16, 24);
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(sx + 8, ry, sw - 16, 24);
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx + 16, ry + 8, 48, 4);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(sx + 82, ry + 8, sw - 108, 4);
      ctx.fillRect(sx + 82, ry + 15, sw - 148, 3);
    }
  };

  const drawPhotoCard = (px: number, py: number, pw: number, ph: number, seed: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px + 3, py + 4, pw, ph);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px, py, pw, ph);

    const ix = px + 6;
    const iy = py + 6;
    const iw = pw - 12;
    const ih = ph - 14;

    const palettes = [
      ['#cbd5e1', '#1e3a8a', '#3b82f6'],
      ['#e2e8f0', '#0f766e', '#facc15'],
      ['#dbeafe', '#334155', '#22c55e'],
      ['#f1f5f9', '#1e40af', '#f97316'],
      ['#e5e7eb', '#374151', '#06b6d4'],
    ];
    const pal = palettes[seed % palettes.length];

    ctx.fillStyle = pal[0];
    ctx.fillRect(ix, iy, iw, ih * 0.62);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ix, iy + ih * 0.62, iw, ih * 0.38);

    ctx.fillStyle = pal[2];
    ctx.fillRect(ix + 6 + ((seed * 17) % 28), iy + 10, iw * 0.38, ih * 0.44);

    const people = 2 + (seed % 3);
    for (let p = 0; p < people; p++) {
      const ux = ix + 18 + p * ((iw - 34) / Math.max(1, people - 1)) * 0.78;
      ctx.fillStyle = '#e5b89b';
      ctx.beginPath();
      ctx.arc(ux, iy + ih * 0.44, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p % 2 === 0 ? pal[1] : '#1d4ed8';
      ctx.fillRect(ux - 6, iy + ih * 0.5, 12, ih * 0.24);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(ux - 5, iy + ih * 0.74, 10, ih * 0.22);
    }
  };

  if (wing === 'left') {
    drawA1KaizenSheet(34, 16, 290, H - 32, '2');

    const gridX = 354;
    const cols = 4;
    const rows = 3;
    const gapX = 14;
    const gapY = 12;
    const cardW = (W - gridX - 24 - gapX * (cols - 1)) / cols;
    const cardH = 96;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        drawPhotoCard(gridX + col * (cardW + gapX), 22 + r * (cardH + gapY), cardW, cardH, r * 7 + col * 3 + 1);
      }
    }
  } else {
    const gridX = 22;
    const sheetW = 290;
    const gridRight = W - sheetW - 50;
    const cols = 5;
    const rows = 4;
    const gapX = 10;
    const gapY = 10;
    const cardW = (gridRight - gridX - gapX * (cols - 1)) / cols;
    const cardH = 92;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        drawPhotoCard(gridX + col * (cardW + gapX), 24 + r * (cardH + gapY), cardW, cardH, r * 11 + col * 5 + 2);
      }
    }

    drawA1KaizenSheet(W - sheetW - 28, 16, sheetW, H - 32, '3');
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Standing royal-blue "POST KANBAN — HEADING & ROLLING" board graphic
 * situated along the center walkway directly in front of the green Cold Heading & Thread Rolling training machines.
 */
export function getTcPostKanbanStandingTexture(): THREE.CanvasTexture {
  const key = 'tc-post-kanban-standing-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 620;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Royal-blue powder-coated metal board background
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0369a1');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle white inner trim border
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  // Bright yellow top header strip: "POST KANBAN"
  ctx.fillStyle = '#facc15';
  ctx.fillRect(24, 24, W - 48, 42);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, 42);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POST KANBAN', W / 2, 46);

  // Crisp white center plaque: "HEADING / & / ROLLING"
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(102, 82, W - 204, 152);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(102, 82, W - 204, 152);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 38px "Inter", sans-serif';
  ctx.fillText('HEADING', W / 2, 120);
  ctx.font = '800 32px "Inter", sans-serif';
  ctx.fillText('&', W / 2, 160);
  ctx.font = '800 38px "Inter", sans-serif';
  ctx.fillText('ROLLING', W / 2, 200);

  // Dark recessed slotted kanban card rack housing (mid-section)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(28, 252, W - 56, 134);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.strokeRect(28, 252, W - 56, 134);

  // Vertical metal slot dividers & colorful kanban cards tucked inside slots
  const slotCount = 26;
  const rackX = 40;
  const rackW = W - 80;
  const step = rackW / slotCount;
  const cardColors = ['#f8fafc', '#fde047', '#f8fafc', '#86efac', '#fca5a5', '#93c5fd', '#f8fafc'];
  for (let i = 0; i < slotCount; i++) {
    const sx = rackX + i * step;
    // Vertical steel divider
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx, 260, 3, 118);
    // Colored kanban cards peeking out in varied positions
    if (i < 5 || (i > 12 && i < 16) || i > 21) {
      ctx.fillStyle = cardColors[i % cardColors.length];
      ctx.fillRect(sx + 4, 266 + (i % 3) * 8, Math.max(6, step - 6), 96 - (i % 3) * 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 6, 274 + (i % 3) * 8, Math.max(3, step - 10), 10);
    }
  }
  // Horizontal bottom retaining lip on card rack
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(28, 366, W - 56, 20);

  // Lower solid bright royal-blue fascia panel with subtle bolt dots
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(26, 404, W - 52, H - 432);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 404, W - 52, H - 432);

  for (const [bx, by] of [
    [42, 420],
    [W - 42, 420],
    [42, H - 42],
    [W - 42, H - 42],
  ]) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Large colorful "Terapkan 5R di Tempat Kerja" wall poster with handprint & 5 colored badges (Ringkas–Rajin).
 */
export function getTc5rHandPosterTexture(): THREE.CanvasTexture {
  const key = 'tc-5r-hand-poster-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Warm parchment / sage editorial poster background
  ctx.fillStyle = '#d6d3c4';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#3f4e3c';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 15px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PT SAGA HIKARI TEKNINDO SEJATI', W / 2, 19);

  // Header ribbon "Terapkan" + Huge Red "5R" + Green bubble "agar SEHAT, SELAMAT dan PRODUKTIF"
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(36, 56, 200, 38);
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 26px "Inter", sans-serif';
  ctx.fillText('Terapkan', 136, 75);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 132px "Inter", sans-serif';
  ctx.fillText('5', 96, 178);
  ctx.font = '900 72px "Inter", sans-serif';
  ctx.fillText('R', 178, 150);
  ctx.fillStyle = '#1e293b';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('di Tempat', 152, 194);
  ctx.fillText('Kerja', 152, 220);

  // Green rounded callout top-right
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.roundRect(272, 68, 210, 128, 26);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('agar SEHAT,', 377, 108);
  ctx.fillText('SELAMAT dan', 377, 134);
  ctx.fillText('PRODUKTIF', 377, 160);

  // 5 Colorful Circular Badges arching over the handprint
  const badges: Array<[number, number, string, string, string]> = [
    [92, 412, '#be185d', '1', 'RINGKAS'],
    [136, 304, '#b91c1c', '2', 'RAPI'],
    [256, 276, '#0369a1', '3', 'RESIK'],
    [372, 316, '#1d4ed8', '4', 'RAWAT'],
    [420, 412, '#4c1d95', '5', 'RAJIN'],
  ];
  for (const [bx, by, col, num, title] of badges) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 18px "Inter", sans-serif';
    ctx.fillText(title, bx, by - 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px "Inter", sans-serif';
    ctx.fillText(num, bx, by + 18);
  }

  // Stylized warm white open hand silhouette in lower center
  ctx.fillStyle = '#f8f5ee';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(198, 430, 138, 175, 42);
  ctx.fill();
  ctx.stroke();
  const fingers: Array<[number, number, number, number, number]> = [
    [172, 476, 32, 92, -0.58],
    [206, 376, 30, 104, -0.14],
    [248, 356, 32, 114, 0],
    [292, 376, 30, 104, 0.14],
    [332, 426, 28, 92, 0.34],
  ];
  for (const [fx, fy, fw, fh, rot] of fingers) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.roundRect(-fw / 2, -fh / 2, fw, fh, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#ef4444';
  ctx.font = '900 44px "Inter", sans-serif';
  ctx.fillText('5R', 268, 520);

  // Bottom-right dark "P1" badge
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(444, 578, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px "Inter", sans-serif';
  ctx.fillText('P1', 444, 580);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Dark motivational quote wall posters in the Office North Bay ("PENDAPATAN BESAR KECIL" & "HARUS ADA YANG DIKORBANKAN").
 */
export function getTcDarkQuotePosterTexture(variant: 'pendapatan' | 'korbankan'): THREE.CanvasTexture {
  const key = `tc-dark-quote-poster-${variant}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 420;
  const H = 560;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1e242b');
  bg.addColorStop(1, '#0f1318');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.textBaseline = 'middle';
  if (variant === 'pendapatan') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 24px "Inter", sans-serif';
    ctx.fillText('Bekerjalah dengan ikhlas', W / 2, 86);
    ctx.fillText('Jangan mengeluh soal', W / 2, 124);

    ctx.fillStyle = '#eab308';
    ctx.font = '900 44px "Inter", sans-serif';
    ctx.fillText('PENDAPATAN', W / 2, 188);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 26px "Inter", sans-serif';
    ctx.fillText('Tidak ada orang yang', W / 2, 256);

    ctx.fillStyle = '#facc15';
    ctx.font = '900 84px "Inter", sans-serif';
    ctx.fillText('BESAR', W / 2, 336);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 24px "Inter", sans-serif';
    ctx.fillText('Jika tak di mulai dari yang', W / 2, 420);

    ctx.fillStyle = '#facc15';
    ctx.font = '900 52px "Inter", sans-serif';
    ctx.fillText('KECIL', W / 2, 480);
  } else {
    ctx.textAlign = 'left';
    const lines = [
      '"HARUS ADA',
      'YANG',
      'DIKORBANKAN',
      'KETIKA KAMU',
      'INGIN MENGUBAH',
      'MASA DEPAN',
      'YANG LEBIH',
      'MAPAN."',
    ];
    lines.forEach((line, idx) => {
      ctx.fillStyle = idx === 2 || idx === 7 ? '#f8fafc' : '#cbd5e1';
      ctx.font = idx === 2 || idx === 7 ? '900 36px "Inter", sans-serif' : '800 32px "Inter", sans-serif';
      ctx.fillText(line, 36, 74 + idx * 52);
    });
    // Subtle monochrome portrait badge bottom-right
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(340, 486, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(340, 474, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(318, 496, 44, 30);
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Large wall-mounted royal-blue "TOOL LICENSE" board with 2 rows x 9 columns (18 red/white operator license cards).
 */
export function getTcToolLicenseBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-tool-license-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1280;
  const H = 480;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Centered white header plaque "TOOL LICENSE"
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(W / 2 - 140, 14, 280, 38);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOOL LICENSE', W / 2, 34);

  // Horizontal blue divider bar
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 62);
  ctx.lineTo(W - 20, 62);
  ctx.stroke();

  // 2 rows x 9 columns of white-top / crimson-bottom vertical license cards (matching Photo 1 & 2!)
  const cols = 9;
  const rows = 2;
  const padX = 28;
  const gapX = 16;
  const cardW = (W - padX * 2 - gapX * (cols - 1)) / cols;
  const cardH = 182;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      // Leave far-right bottom slot empty/spare like Photo 2 for authenticity
      if (r === 1 && col === 8) continue;
      const x = padX + col * (cardW + gapX);
      const y = 76 + r * (cardH + 22);

      // White upper license card
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x, y, cardW, cardH * 0.56);
      // Crimson-red lower sleeve pocket
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y + cardH * 0.56, cardW, cardH * 0.44);

      // Small blue/grey top title + miniature tool icon / photo box
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(x + 8, y + 8, cardW - 16, 12);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 12, y + 28, cardW - 24, 42);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 18, y + 40, cardW - 36, 18);

      // Subtle white text lines on red sleeve
      ctx.fillStyle = '#fee2e2';
      ctx.fillRect(x + 14, y + cardH * 0.68, cardW - 28, 6);
      ctx.fillRect(x + 22, y + cardH * 0.8, cardW - 44, 6);

      ctx.strokeStyle = '#1e40af';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tall vertical "Mari kita berHEMAT & beRUBAH — SHTS GOES CARBON NEUTRAL" banner (Save Energy / Water / Gas, Air & Oil).
 */
export function getTcCarbonNeutralBannerTexture(): THREE.CanvasTexture {
  const key = 'tc-carbon-neutral-banner-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 440;
  const H = 820;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Header SHTS strip
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 16px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PT SAGA HIKARI TEKNINDO SEJATI', W / 2, 42);

  // Teal/Orange Hero Title Card
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.roundRect(30, 74, W - 60, 152, 18);
  ctx.fill();
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(54, 96, W - 108, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Inter", sans-serif';
  ctx.fillText('Mari kita', W / 2, 122);
  ctx.fillText('berHEMAT &', W / 2, 154);
  ctx.fillText('beRUBAH', W / 2, 186);

  // 3 Numbered Eco-Action Sections
  const sections: Array<[number, string, string, string]> = [
    [264, '1. SAVE ENERGY', 'Matikan lampu & AC bila tidak dipakai.', '#0284c7'],
    [442, '2. SAVE WATER', 'Matikan keran air setelah digunakan.', '#0ea5e9'],
    [612, '3. SAVE GAS, AIR & OIL', 'Hindari kebocoran gas, angin dan oli.', '#16a34a'],
  ];
  for (const [sy, title, desc, col] of sections) {
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.roundRect(28, sy, W - 56, 146, 14);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px "Inter", sans-serif';
    ctx.fillText(title, W / 2, sy + 32);
    ctx.fillStyle = '#334155';
    ctx.font = '600 17px "Inter", sans-serif';
    ctx.fillText(desc, W / 2, sy + 64);

    // Mini graphic badges
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(96, sy + 110, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(220, sy + 110, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(344, sy + 110, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom orange footer "SHTS GOES CARBON NEUTRAL"
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(16, H - 56, W - 32, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px "Inter", sans-serif';
  ctx.fillText('SHTS GOES CARBON NEUTRAL', W / 2, H - 36);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Slanted tripod display plaque "SAGA TEMPO DOELOE" in front of the vintage green Heading CH4 machine (Photo 3 left!).
 */
export function getTcSagaTempoDoeloeTexture(): THREE.CanvasTexture {
  const key = 'tc-saga-tempo-doeloe-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 380;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Warm vintage parchment paper background inside dark frame
  ctx.fillStyle = '#e7dcc2';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#78716c';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.fillStyle = '#1c1917';
  ctx.font = '900 32px "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAGA TEMPO DOELOE', W / 2, 46);

  // 3 Vintage Sepia/Monochrome Factory Archive Photos
  const frames: Array<[number, number, number, number]> = [
    [34, 82, 206, 130],
    [270, 82, 206, 130],
    [136, 228, 240, 124],
  ];
  frames.forEach(([fx, fy, fw, fh], i) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx - 4, fy - 4, fw + 8, fh + 8);
    ctx.fillStyle = i === 1 ? '#64748b' : '#57534e';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(fx + 14, fy + 20, fw * 0.48, fh * 0.55);
    ctx.fillStyle = '#292524';
    ctx.fillRect(fx + fw * 0.62, fy + 32, fw * 0.28, fh * 0.44);
  });

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Brushed silver/acrylic commemorative founding plaque "TRAINING CENTER SAGA WISH KEY" & gold-framed gallery photos (Photo 3 right!).
 */
export function getTcFoundingPlaqueTexture(variant: 'main' | 'cert' | 'photo1' | 'photo2' | 'photo3'): THREE.CanvasTexture {
  const key = `tc-founding-plaque-${variant}-v1`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = variant === 'main' ? 640 : 380;
  const H = variant === 'cert' ? 480 : 380;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  if (variant === 'main') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#e2e8f0');
    grad.addColorStop(0.5, '#f8fafc');
    grad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    // Top SHTS emblem + partner emblem
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4;
    ctx.strokeRect(W / 2 - 96, 30, 82, 54);
    ctx.strokeRect(W / 2 + 14, 30, 82, 54);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 22px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHTS', W / 2 - 55, 58);
    ctx.fillText('SWK', W / 2 + 55, 58);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 30px "Inter", sans-serif';
    ctx.fillText('TRAINING CENTER SAGA WISH KEY', W / 2, 134);
    ctx.fillStyle = '#334155';
    ctx.font = '700 22px "Inter", sans-serif';
    ctx.fillText('PT. SAGA HIKARI TEKNINDO SEJATI', W / 2, 174);

    // Engraved inauguration text & signature lines
    ctx.fillStyle = '#64748b';
    for (let r = 0; r < 3; r++) {
      ctx.fillRect(110, 214 + r * 22, W - 220, 6);
    }
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(140, 320);
    ctx.bezierCurveTo(180, 286, 220, 336, 260, 304);
    ctx.moveTo(370, 320);
    ctx.bezierCurveTo(410, 288, 450, 334, 495, 302);
    ctx.stroke();
  } else if (variant === 'cert') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 24px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIAGAM PENGHARGAAN', W / 2, 66);
    ctx.fillStyle = '#64748b';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(46, 110 + i * 28, W - 92, 8);
    }
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(W / 2, 412, 28, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const pal =
      variant === 'photo1'
        ? ['#cbd5e1', '#1e40af', '#0f766e']
        : variant === 'photo2'
          ? ['#e2e8f0', '#334155', '#b45309']
          : ['#dbeafe', '#1e3a8a', '#15803d'];
    ctx.fillStyle = pal[0];
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    ctx.fillStyle = pal[2];
    ctx.fillRect(36, 62, 132, 168);
    // Group inauguration figures
    for (let p = 0; p < 4; p++) {
      const px = 110 + p * 58;
      ctx.fillStyle = '#e5b89b';
      ctx.beginPath();
      ctx.arc(px, 164, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p % 2 === 0 ? pal[1] : '#f8fafc';
      ctx.fillRect(px - 18, 184, 36, 84);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px - 14, 268, 28, 66);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Overhead green glowing "JALUR EVAKUASI" directional exit sign (Photo 1 top-left!).
 */
export function getTcEvacuationSignTexture(): THREE.CanvasTexture {
  const key = 'tc-evacuation-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 420;
  const H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  // Left chevron arrow
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(32, H / 2);
  ctx.lineTo(78, 34);
  ctx.lineTo(96, 34);
  ctx.lineTo(54, H / 2);
  ctx.lineTo(96, H - 34);
  ctx.lineTo(78, H - 34);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JALUR', 202, 58);
  ctx.fillText('EVAKUASI', 202, 102);

  // Running exit pictogram on right
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(326, 32, 62, 96);
  ctx.fillStyle = '#065f46';
  ctx.beginPath();
  ctx.arc(356, 54, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(346, 68, 22, 34);
  ctx.fillRect(334, 100, 18, 22);
  ctx.fillRect(362, 102, 18, 20);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Twin stacked blue-bordered directional "Toilet & Mushola" wayfinding plaque
 * mounted on the front structural steel column in Ruang Training Mesin (Photo 2 foreground!).
 */
export function getTcToiletSignTexture(): THREE.CanvasTexture {
  const key = 'tc-toilet-mushola-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 280;
  const H = 560;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, W, H);

  const drawPanel = (y0: number, subtitle: string, arrowType: 'up' | 'turn') => {
    const ph = 266;
    // White panel card + bold royal-blue top & bottom bands
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, y0, W - 16, ph);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(8, y0, W - 16, 22);
    ctx.fillRect(8, y0 + ph - 22, W - 16, 22);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Toilet & Mushola', W / 2, y0 + 52);
    ctx.font = '600 14px "Inter", sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(subtitle, W / 2, y0 + 76);

    // Left pictogram icons (WC + Mosque/Prayer)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, y0 + 104, 64, 54);
    ctx.strokeRect(42, y0 + 168, 64, 54);
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 20px "Inter", sans-serif';
    ctx.fillText('WC', 74, y0 + 132);
    // Mosque dome silhouette
    ctx.beginPath();
    ctx.arc(74, y0 + 198, 15, Math.PI, 0);
    ctx.lineTo(89, y0 + 214);
    ctx.lineTo(59, y0 + 214);
    ctx.closePath();
    ctx.fill();

    // Right directional arrow
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (arrowType === 'up') {
      ctx.beginPath();
      ctx.moveTo(188, y0 + 208);
      ctx.lineTo(188, y0 + 124);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(188, y0 + 108);
      ctx.lineTo(166, y0 + 140);
      ctx.lineTo(210, y0 + 140);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(166, y0 + 134);
      ctx.lineTo(196, y0 + 134);
      ctx.lineTo(196, y0 + 208);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(152, y0 + 134);
      ctx.lineTo(176, y0 + 116);
      ctx.lineTo(176, y0 + 152);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawPanel(10, '(Samping Pos Security)', 'up');
  drawPanel(284, '(Plant 2)', 'turn');

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Large royal-blue "Aktivitas Training" wall photo gallery board mounted along West outer wall (Photo 1 & 4 right!).
 */
export function getTcAktivitasTrainingBoardTexture(variant: 1 | 2): THREE.CanvasTexture {
  const key = `tc-aktivitas-training-board-v1-${variant}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // White top header strip
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(W / 2 - 140, 14, 280, 36);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(variant === 1 ? 'Aktivitas Training' : 'Dokumentasi Training', W / 2, 33);

  // Thin white grid lines like Photo 4 right wall!
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 62);
  ctx.lineTo(W - 20, 62);
  ctx.moveTo(20, 412);
  ctx.lineTo(W - 20, 412);
  ctx.stroke();

  const cols = 6;
  const rows = 3;
  const padX = 28;
  const gapX = 16;
  const cardW = (W - padX * 2 - gapX * (cols - 1)) / cols;
  const rowYs = [74, 240, 430];
  const cardH = 148;
  const palettes = [
    ['#cbd5e1', '#1e3a8a', '#3b82f6'],
    ['#e2e8f0', '#0f766e', '#facc15'],
    ['#dbeafe', '#334155', '#22c55e'],
    ['#f1f5f9', '#1e40af', '#f97316'],
  ];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const seed = variant * 23 + r * 7 + col * 3;
      const x = padX + col * (cardW + gapX);
      const y = rowYs[r];
      const pal = palettes[seed % palettes.length];
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.fillStyle = pal[0];
      ctx.fillRect(x + 7, y + 7, cardW - 14, cardH * 0.58);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 7, y + 7 + cardH * 0.58, cardW - 14, cardH * 0.3);
      // Small factory machine block + trainees
      ctx.fillStyle = pal[2];
      ctx.fillRect(x + 14, y + 22, cardW * 0.36, 48);
      for (let p = 0; p < 3; p++) {
        const px = x + cardW * 0.5 + p * 22;
        ctx.fillStyle = '#e5b89b';
        ctx.beginPath();
        ctx.arc(px, y + 66, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p % 2 === 0 ? pal[1] : '#1d4ed8';
        ctx.fillRect(px - 8, y + 75, 16, 36);
      }
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 16, y + cardH - 12, cardW - 32, 4);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 4-Panel royal-blue "TR & ROLLING — SETUP DIE" technical instruction board mounted on the showcase table (Photo 4 center!).
 */
export function getTcSetupDieBoardTexture(): THREE.CanvasTexture {
  const key = 'tc-setup-die-board-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 360;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Orange header bar centered at top
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(W / 2 - 180, 10, 360, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TR DAN SETUP DIE ROLLING', W / 2, 23);

  // 4 Laminated White Technical Sheets side-by-side
  const cols = 4;
  const padX = 24;
  const gapX = 18;
  const sw = (W - padX * 2 - gapX * (cols - 1)) / cols;
  for (let i = 0; i < cols; i++) {
    const sx = padX + i * (sw + gapX);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, 48, sw, H - 68);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(sx + 10, 58, sw - 20, 20);
    // Technical table lines & mini step photos
    ctx.fillStyle = '#94a3b8';
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(sx + 12, 90 + r * 16, sw - 24, 6);
    }
    if (i === 1 || i === 2) {
      for (let g = 0; g < 4; g++) {
        const gx = sx + 14 + (g % 2) * (sw * 0.46);
        const gy = 182 + Math.floor(g / 2) * 62;
        ctx.fillStyle = g % 2 === 0 ? '#475569' : '#334155';
        ctx.fillRect(gx, gy, sw * 0.4, 52);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(gx + 8, gy + 12, sw * 0.22, 24);
      }
    } else {
      ctx.fillStyle = '#cbd5e1';
      for (let r = 0; r < 6; r++) {
        ctx.fillRect(sx + 12, 182 + r * 18, sw - 24, 9);
      }
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 12-Pocket (3x4) royal-blue small sample pouch organizer mounted above the Die Setup showcase table (Photo 4 center-top!).
 */
export function getTcPocketOrganizerTexture(): THREE.CanvasTexture {
  const key = 'tc-pocket-organizer-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 380;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(W / 2 - 90, 12, 180, 24);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 13px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAMPLE PART & BOLT', W / 2, 24);

  const cols = 4;
  const rows = 3;
  const padX = 24;
  const gapX = 14;
  const gapY = 14;
  const pw = (W - padX * 2 - gapX * (cols - 1)) / cols;
  const ph = (H - 64 - gapY * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const px = padX + col * (pw + gapX);
      const py = 48 + r * (ph + gapY);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#bfdbfe';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
      // Small white sample tag + bolt silhouette inside clear pouch
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px + 8, py + 8, pw - 16, 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px + pw / 2 - 6, py + 34, 12, ph - 46);
      ctx.fillRect(px + pw / 2 - 14, py + 32, 28, 10);
    }
  }

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Wide overhead "HUMAN DEVELOPMENT TRAINING CENTER — PT SAGA HIKARI TEKNINDO SEJATI" colorful wall banner (Photo 1 upper right!).
 */
export function getTcHdTrainingBannerTexture(): THREE.CanvasTexture {
  const key = 'tc-hd-training-banner-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 1024;
  const H = 280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Colorful geometric mosaic squares on left & right wings (matching Photo 1 & earlier panoramic background!)
  const mosaicCols = ['#3b82f6', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = mosaicCols[i % mosaicCols.length];
    ctx.globalAlpha = 0.78;
    ctx.fillRect(16 + (i % 4) * 44, 24 + Math.floor(i / 4) * 54, 38, 44);
    ctx.fillRect(W - 196 + (i % 4) * 44, 24 + Math.floor(i / 4) * 54, 38, 44);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 32px "Inter", sans-serif';
  ctx.fillText('HUMAN DEVELOPMENT TRAINING CENTER', W / 2, 76);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 22px "Inter", sans-serif';
  ctx.fillText('With "SAGA WISH KEY" We Trust — Building Better People', W / 2, 134);

  ctx.fillStyle = '#1e40af';
  ctx.fillRect(210, 184, W - 420, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Inter", sans-serif';
  ctx.fillText('PT. SAGA HIKARI TEKNINDO SEJATI', W / 2, 212);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Blue-and-white interior sign inside Simulator 5R booth: "RAPIHKAN BENDA KERJA SETELAH PEMAKAIAN".
 */
export function getTcSim5rRapihkanSignTexture(): THREE.CanvasTexture {
  const key = 'tc-sim5r-rapihkan-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 360;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // White outer frame + royal-blue inner field matching factory photo
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1e50b5';
  ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 44px "Inter", sans-serif';
  ctx.fillText('RAPIHKAN BENDA', W / 2, 108);
  ctx.fillText('KERJA SETELAH', W / 2, 180);
  ctx.fillText('PEMAKAIAN', W / 2, 252);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Blue-and-white interior sign inside Simulator 5R booth: "MATIKAN LISTRIK JIKA SUDAH TIDAK DIGUNAKAN" with yellow lightning bolts.
 */
export function getTcSim5rMatikanListrikSignTexture(): THREE.CanvasTexture {
  const key = 'tc-sim5r-matikan-listrik-sign-v1';
  const existing = textureCache.get(key);
  if (existing) return existing;

  const W = 512;
  const H = 360;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1e50b5';
  ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 42px "Inter", sans-serif';
  ctx.fillText('MATIKAN LISTRIK', W / 2, 106);
  ctx.fillText('JIKA SUDAH TIDAK', W / 2, 178);
  ctx.fillText('DIGUNAKAN', W / 2, 250);

  // Two bright yellow lightning bolts flanking "DIGUNAKAN" (matching factory photo!)
  const drawBolt = (bx: number, by: number) => {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(bx + 6, by - 30);
    ctx.lineTo(bx - 14, by + 2);
    ctx.lineTo(bx - 1, by + 2);
    ctx.lineTo(bx - 10, by + 32);
    ctx.lineTo(bx + 15, by - 4);
    ctx.lineTo(bx + 2, by - 4);
    ctx.closePath();
    ctx.fill();
  };
  drawBolt(88, 248);
  drawBolt(W - 88, 248);

  const tex = finalizeTexture(c, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}
