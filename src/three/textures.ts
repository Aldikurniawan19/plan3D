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
