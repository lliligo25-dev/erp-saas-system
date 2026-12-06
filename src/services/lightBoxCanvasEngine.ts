/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  getAspectSpec,
  getColorPresetSpec,
  LightBoxAspectId,
  LightBoxCinemaAssists,
  LightBoxColorPresetId,
  LightBoxGrading,
  LightBoxGridOverlay,
} from './lightBoxMediaStore';

export interface HistogramMetrics {
  luma: Uint16Array; // 64 bins
  r: Uint16Array; // 64 bins
  g: Uint16Array; // 64 bins
  b: Uint16Array; // 64 bins
  shadowClipPct: number;
  highlightClipPct: number;
}

export type LightBoxWatermarkPosition = 'bottom-left' | 'bottom-right' | 'center';

export interface LightBoxWatermarkComposeOptions {
  showTimestamp: boolean;
  showOrderCode: boolean;
  showLocation: boolean;
  orderCode: string;
  location: string;
  operatorName?: string;
  tenantId?: string;
  now?: Date;
}

/**
 * Composes dynamic watermark overlay lines strictly from the enabled layer fields
 * (timestamp, order code, shooting location, and optional operator).
 */
export function composeWatermarkLines(opts: LightBoxWatermarkComposeOptions): string[] {
  const lines: string[] = [];

  if (opts.showTimestamp) {
    const nowStr = new Intl.DateTimeFormat('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(opts.now ?? new Date());
    lines.push(`光匣存證 · ${nowStr}`);
  }

  if (opts.showOrderCode) {
    const code = opts.orderCode.trim();
    const op = opts.operatorName?.trim() || '';
    const tenant = opts.tenantId?.trim() || '';
    const parts: string[] = [`訂單編號 ${code || '未填單號'}`];
    if (op) {
      parts.push(`人員 ${op}`);
    } else if (tenant) {
      parts.push(tenant);
    }
    lines.push(parts.join(' · '));
  }

  if (opts.showLocation) {
    const loc = opts.location.trim();
    lines.push(`拍攝地 ${loc || '現場實拍'}`);
  }

  return lines;
}

export interface OpticalRenderParams {
  aspectId: LightBoxAspectId;
  centerLock: boolean;
  zoom: number; // 1.0 - 3.0
  mirror: boolean;
  colorPresetId: LightBoxColorPresetId;
  grading: LightBoxGrading;
  gridOverlay: LightBoxGridOverlay;
  cinemaMode: boolean;
  cinemaAssists: LightBoxCinemaAssists;
  rollDegrees: number;
  watermarkEnabled: boolean;
  watermarkLines: string[];
  watermarkPosition?: LightBoxWatermarkPosition;
  watermarkOpacity?: number; // 0.15 - 1.0
  includeHudOverlays: boolean;
}

/**
 * Builds the combined CSS Canvas filter string for the active color preset + 5-axis grading.
 */
export function buildCanvasFilterString(
  colorPresetId: LightBoxColorPresetId,
  grading: LightBoxGrading
): string {
  const preset = getColorPresetSpec(colorPresetId);
  const exp = preset.baseGrading.exposure + grading.exposure;
  const con = preset.baseGrading.contrast + grading.contrast;
  const sat = preset.baseGrading.saturation + grading.saturation;

  const brightness = Math.max(0.35, Math.min(2.1, 1 + exp / 100));
  const contrast = Math.max(0.4, Math.min(2.2, 1 + con / 100));
  const saturate = preset.grayscale ? 0 : Math.max(0, Math.min(2.4, 1 + sat / 100));
  const sepia = preset.sepia ?? 0;

  const parts = [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];
  if (sepia > 0) {
    parts.push(`sepia(${sepia.toFixed(3)})`);
  }
  return parts.join(' ');
}

/**
 * Computes exact center-locked optical crop rectangle on a source video/studio canvas.
 */
export function computeOpticalCrop(
  srcW: number,
  srcH: number,
  targetRatio: number,
  zoom: number,
  centerLock: boolean
): { sx: number; sy: number; sw: number; sh: number } {
  const safeZoom = Math.max(1, Math.min(3, zoom));
  const srcRatio = srcW / Math.max(1, srcH);

  let baseW = srcW;
  let baseH = srcH;
  if (srcRatio > targetRatio) {
    baseH = srcH;
    baseW = srcH * targetRatio;
  } else {
    baseW = srcW;
    baseH = srcW / targetRatio;
  }

  const sw = baseW / safeZoom;
  const sh = baseH / safeZoom;

  // When centerLock is enabled, strictly lock geometric center (50%, 50%).
  // When unlocked, slightly favor optical upper-center headroom (48% Y) for natural portraits.
  const sx = (srcW - sw) * 0.5;
  const sy = centerLock ? (srcH - sh) * 0.5 : (srcH - sh) * 0.46;

  return {
    sx: Math.max(0, Math.min(srcW - sw, sx)),
    sy: Math.max(0, Math.min(srcH - sh, sy)),
    sw,
    sh,
  };
}

/**
 * Draws a calibrated Virtual Photography Studio scene onto a source canvas when no physical camera
 * is connected or permission is declined. Features studio lighting, organic gift-box & ceramic
 * tea vessel hero subject, calibrated Macbeth-style color patches, and subtle turntable motion.
 */
export function renderVirtualStudioSource(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number
): void {
  const t = timeMs * 0.001;
  const driftX = Math.sin(t * 0.65) * width * 0.018;
  const driftY = Math.cos(t * 0.45) * height * 0.008;

  // 1. Studio Cyclorama Backdrop (neutral dark studio sweep with soft key falloff)
  const bg = ctx.createRadialGradient(
    width * 0.5 + driftX,
    height * 0.36 + driftY,
    width * 0.05,
    width * 0.5,
    height * 0.5,
    width * 0.78
  );
  bg.addColorStop(0, '#3D424D');
  bg.addColorStop(0.42, '#22262E');
  bg.addColorStop(1, '#101217');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Studio Horizon Table Surface
  const horizonY = height * 0.66;
  const tableGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  tableGrad.addColorStop(0, '#282C34');
  tableGrad.addColorStop(0.25, '#1D2027');
  tableGrad.addColorStop(1, '#111318');
  ctx.fillStyle = tableGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Subtle table edge hairline
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();

  // 3. Soft overhead studio key-light reflection beam
  const keyGrad = ctx.createRadialGradient(
    width * 0.52 + driftX * 1.3,
    horizonY + height * 0.03,
    width * 0.02,
    width * 0.52 + driftX * 1.3,
    horizonY + height * 0.03,
    width * 0.34
  );
  keyGrad.addColorStop(0, 'rgba(229, 169, 59, 0.24)');
  keyGrad.addColorStop(0.55, 'rgba(255, 248, 232, 0.06)');
  keyGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = keyGrad;
  ctx.fillRect(0, horizonY - height * 0.28, width, height * 0.56);

  // 4. Center Turntable Pedestal
  const cx = width * 0.5 + driftX * 0.45;
  const baseY = horizonY + height * 0.06;
  const pedRx = Math.min(width, height) * 0.25;
  const pedRy = pedRx * 0.22;

  // Cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(cx + 10, baseY + 26, pedRx * 1.08, pedRy * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pedestal side cylinder
  const pedHeight = Math.min(width, height) * 0.048;
  const pedBody = ctx.createLinearGradient(cx - pedRx, baseY, cx + pedRx, baseY);
  pedBody.addColorStop(0, '#1B1E24');
  pedBody.addColorStop(0.35, '#333844');
  pedBody.addColorStop(0.7, '#222630');
  pedBody.addColorStop(1, '#14171D');
  ctx.fillStyle = pedBody;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + pedHeight, pedRx, pedRy, 0, 0, Math.PI);
  ctx.lineTo(cx - pedRx, baseY);
  ctx.ellipse(cx, baseY, pedRx, pedRy, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // Pedestal top surface
  const pedTop = ctx.createLinearGradient(cx - pedRx, baseY - pedRy, cx + pedRx, baseY + pedRy);
  pedTop.addColorStop(0, '#3C424F');
  pedTop.addColorStop(0.5, '#2B303A');
  pedTop.addColorStop(1, '#1E222A');
  ctx.fillStyle = pedTop;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, pedRx, pedRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229, 169, 59, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 5. Hero Product 1: Matte Olive-Gold Organic Gift Box (left-center)
  const unit = Math.min(width, height);
  const boxW = unit * 0.22;
  const boxH = unit * 0.28;
  const boxX = cx - boxW * 0.78;
  const boxY = baseY - boxH - unit * 0.008;

  const boxGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
  boxGrad.addColorStop(0, '#4E5B4C');
  boxGrad.addColorStop(0.55, '#374236');
  boxGrad.addColorStop(1, '#262E25');
  ctx.fillStyle = boxGrad;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Subtle highlight rim on box left edge
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(boxX, boxY, 3, boxH);

  // Gold foil band & label on gift box
  const labelY = boxY + boxH * 0.24;
  ctx.fillStyle = '#F3ECE0';
  ctx.fillRect(boxX + boxW * 0.14, labelY, boxW * 0.72, boxH * 0.44);
  ctx.fillStyle = '#E5A93B';
  ctx.fillRect(boxX + boxW * 0.14, labelY, boxW * 0.72, 5);
  ctx.fillStyle = '#1D222B';
  ctx.font = `700 ${Math.max(12, Math.round(unit * 0.028))}px "Plus Jakarta Sans", "Noto Sans TC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('產銷嚴選', boxX + boxW * 0.5, labelY + boxH * 0.18);
  ctx.fillStyle = '#6B7280';
  ctx.font = `600 ${Math.max(9, Math.round(unit * 0.017))}px "JetBrains Mono", monospace`;
  ctx.fillText('ORIGIN 100%', boxX + boxW * 0.5, labelY + boxH * 0.31);

  // 6. Hero Product 2: Warm Amber Ceramic Vessel / Bottle (right-center)
  const jarW = unit * 0.16;
  const jarH = unit * 0.23;
  const jarX = cx + unit * 0.02;
  const jarY = baseY - jarH + unit * 0.015;

  const jarGrad = ctx.createLinearGradient(jarX, jarY, jarX + jarW, jarY);
  jarGrad.addColorStop(0, '#78481F');
  jarGrad.addColorStop(0.28, '#E5A93B');
  jarGrad.addColorStop(0.45, '#F9DF9E'); // specular highlight (triggers zebra 92% test!)
  jarGrad.addColorStop(0.68, '#B87624');
  jarGrad.addColorStop(1, '#4C2B10');
  ctx.fillStyle = jarGrad;
  ctx.beginPath();
  ctx.roundRect(jarX, jarY, jarW, jarH, [jarW * 0.24, jarW * 0.24, 10, 10]);
  ctx.fill();

  // Bottle cap
  ctx.fillStyle = '#181B22';
  ctx.beginPath();
  ctx.roundRect(jarX + jarW * 0.24, jarY - jarH * 0.14, jarW * 0.52, jarH * 0.16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(jarX + jarW * 0.3, jarY - jarH * 0.12, jarW * 0.08, jarH * 0.12);

  // Bright studio softbox specular bar on bottle shoulder (great for peaking + zebra calibration)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.roundRect(jarX + jarW * 0.34, jarY + jarH * 0.12, jarW * 0.09, jarH * 0.54, 4);
  ctx.fill();

  // 7. Calibrated Studio Color Checker Strip (bottom-left of table for live RGB histogram feedback)
  const patchColors = ['#C84B31', '#E5A93B', '#3E8E5A', '#2B7A9E', '#7A5EA8', '#F2F4F8', '#8C93A0', '#161920'];
  const stripW = unit * 0.28;
  const stripH = unit * 0.036;
  const stripX = cx - stripW * 0.5;
  const stripY = baseY + pedHeight + unit * 0.036;
  ctx.fillStyle = '#0D0F13';
  ctx.fillRect(stripX - 4, stripY - 4, stripW + 8, stripH + 8);
  const pw = stripW / patchColors.length;
  patchColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(stripX + i * pw + 1, stripY, pw - 2, stripH);
  });

  // 8. Subtle Optical Studio Reference Tick Marks near top corners
  const pulseAlpha = 0.28 + Math.sin(t * 1.4) * 0.08;
  ctx.strokeStyle = `rgba(255,255,255,${pulseAlpha.toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.12, height * 0.14);
  ctx.lineTo(width * 0.16, height * 0.14);
  ctx.moveTo(width * 0.12, height * 0.14);
  ctx.lineTo(width * 0.12, height * 0.19);
  ctx.moveTo(width * 0.88, height * 0.14);
  ctx.lineTo(width * 0.84, height * 0.14);
  ctx.moveTo(width * 0.88, height * 0.14);
  ctx.lineTo(width * 0.88, height * 0.19);
  ctx.stroke();

  ctx.textAlign = 'left';
}

/**
 * Renders the optical frame (either live <video> or virtual studio canvas) with full
 * center-crop, zoom, mirror, color preset, 5-axis grading, watermark burn-in, and
 * optional cinema assists / composition grids.
 */
export function renderOpticalFrame(
  targetCanvas: HTMLCanvasElement,
  source: HTMLVideoElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  params: OpticalRenderParams
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const spec = getAspectSpec(params.aspectId);
  const crop = computeOpticalCrop(srcW, srcH, spec.ratio, params.zoom, params.centerLock);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Apply preset + grading filter
  ctx.filter = buildCanvasFilterString(params.colorPresetId, params.grading);

  if (params.mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
  ctx.restore();

  // Preset color tint overlay
  const preset = getColorPresetSpec(params.colorPresetId);
  if (preset.tintRgb) {
    const [r, g, b, a] = preset.tintRgb;
    ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Temperature shift overlay (warm amber vs cool tungsten/daylight)
  const totalTemp = preset.baseGrading.temperature + params.grading.temperature;
  if (Math.abs(totalTemp) > 1 && !preset.grayscale) {
    const alpha = Math.min(0.24, (Math.abs(totalTemp) / 100) * 0.38);
    ctx.fillStyle =
      totalTemp > 0 ? `rgba(255, 166, 64, ${alpha.toFixed(3)})` : `rgba(74, 152, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Vignette optical falloff
  const totalVignette = Math.max(0, Math.min(100, preset.baseGrading.vignette + params.grading.vignette));
  if (totalVignette > 2) {
    const vigAlpha = (totalVignette / 100) * 0.72;
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${vigAlpha.toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // Timestamp & ERP order watermark burn-in (burned into both preview & exported photo/video)
  if (params.watermarkEnabled && params.watermarkLines.length > 0) {
    drawWatermarkOverlay(
      ctx,
      w,
      h,
      params.watermarkLines,
      params.watermarkPosition ?? 'bottom-left',
      params.watermarkOpacity ?? 0.85
    );
  }

  // Viewfinder-only overlays (NEVER burned into exported photo/video when includeHudOverlays = false)
  if (params.includeHudOverlays) {
    if (params.cinemaMode && (params.cinemaAssists.zebra92 || params.cinemaAssists.focusPeaking)) {
      drawCinemaPixelAssists(ctx, w, h, params.cinemaAssists.zebra92, params.cinemaAssists.focusPeaking);
    }
    if (params.gridOverlay !== 'none') {
      drawCompositionGrid(ctx, w, h, params.gridOverlay);
    }
    if (params.centerLock) {
      drawCenterLockReticle(ctx, w, h);
    }
    if (params.cinemaMode && params.cinemaAssists.cinemascope239) {
      drawCinemascopeSafeFrame(ctx, w, h);
    }
    if (params.cinemaMode && params.cinemaAssists.spiritLevel) {
      drawSpiritLevel(ctx, w, h, params.rollDegrees);
    }
  }
}

export function drawWatermarkOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lines: string[],
  position: LightBoxWatermarkPosition = 'bottom-left',
  opacity = 0.85
): void {
  if (!lines.length) return;
  const safeOpacity = Math.max(0.15, Math.min(1, Number.isFinite(opacity) ? opacity : 0.85));
  const minEdge = Math.min(w, h);
  const fontSize = Math.max(12, Math.round(minEdge * 0.025));
  const lineH = Math.round(fontSize * 1.44);
  const padX = Math.round(fontSize * 0.95);
  const padY = Math.round(fontSize * 0.68);
  const margin = Math.max(10, Math.round(minEdge * 0.028));

  ctx.save();
  ctx.globalAlpha = safeOpacity;
  ctx.font = `600 ${fontSize}px "JetBrains Mono", "Noto Sans TC", monospace`;

  let maxTextW = 0;
  for (const line of lines) {
    maxTextW = Math.max(maxTextW, ctx.measureText(line).width);
  }

  const boxW = Math.min(w - margin * 2, maxTextW + padX * 2);
  const boxH = lines.length * lineH + padY * 1.5;

  let x = margin;
  let y = h - boxH - margin;
  let align: CanvasTextAlign = 'left';
  let textX = x + padX;

  if (position === 'bottom-right') {
    x = w - boxW - margin;
    y = h - boxH - margin;
    align = 'right';
    textX = x + boxW - padX;
  } else if (position === 'center') {
    x = (w - boxW) * 0.5;
    y = (h - boxH) * 0.5;
    align = 'center';
    textX = x + boxW * 0.5;
  }

  const radius = Math.max(6, Math.round(fontSize * 0.4));
  ctx.fillStyle = position === 'center' ? 'rgba(11, 12, 14, 0.68)' : 'rgba(11, 12, 14, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, radius);
  ctx.fill();

  ctx.strokeStyle = 'rgba(229, 169, 59, 0.85)';
  ctx.lineWidth = Math.max(1.25, Math.round(fontSize * 0.1));
  ctx.stroke();

  // Accent bar inside watermark badge for crisp visual anchor
  ctx.fillStyle = '#E5A93B';
  if (position === 'center') {
    const barW = Math.min(boxW * 0.36, 56);
    ctx.fillRect(x + (boxW - barW) * 0.5, y + 3, barW, Math.max(2, Math.round(fontSize * 0.14)));
  } else if (position === 'bottom-right') {
    ctx.fillRect(x + boxW - Math.max(3, Math.round(fontSize * 0.18)) - 2, y + padY * 0.7, Math.max(3, Math.round(fontSize * 0.18)), boxH - padY * 1.4);
  } else {
    ctx.fillRect(x + 2, y + padY * 0.7, Math.max(3, Math.round(fontSize * 0.18)), boxH - padY * 1.4);
  }

  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;

  lines.forEach((line, idx) => {
    ctx.fillStyle = idx === 0 ? '#E5A93B' : '#F8FAFC';
    ctx.fillText(line, textX, y + padY * 0.8 + idx * lineH, boxW - padX * 2);
  });

  ctx.restore();
}

function drawCompositionGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: LightBoxGridOverlay
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;

  if (mode === 'thirds') {
    for (const f of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(w * f, 0);
      ctx.lineTo(w * f, h);
      ctx.moveTo(0, h * f);
      ctx.lineTo(w, h * f);
      ctx.stroke();
    }
  } else if (mode === 'golden') {
    for (const f of [0.382, 0.618]) {
      ctx.beginPath();
      ctx.moveTo(w * f, 0);
      ctx.lineTo(w * f, h);
      ctx.moveTo(0, h * f);
      ctx.lineTo(w, h * f);
      ctx.stroke();
    }
  } else if (mode === 'crosshair') {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.08;
    ctx.strokeStyle = 'rgba(229, 169, 59, 0.75)';
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.5, cy);
    ctx.lineTo(cx - r * 0.35, cy);
    ctx.moveTo(cx + r * 0.35, cy);
    ctx.lineTo(cx + r * 1.5, cy);
    ctx.moveTo(cx, cy - r * 1.5);
    ctx.lineTo(cx, cy - r * 0.35);
    ctx.moveTo(cx, cy + r * 0.35);
    ctx.lineTo(cx, cy + r * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCenterLockReticle(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(229, 169, 59, 0.68)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx, cy + 8);
  ctx.stroke();
  ctx.restore();
}

function drawCinemascopeSafeFrame(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const targetRatio = 2.39;
  const currentRatio = w / Math.max(1, h);
  let frameW = w;
  let frameH = h;
  if (currentRatio < targetRatio) {
    frameW = w;
    frameH = w / targetRatio;
  } else {
    frameH = h;
    frameW = h * targetRatio;
  }
  const fx = (w - frameW) * 0.5;
  const fy = (h - frameH) * 0.5;

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  if (fy > 1) {
    ctx.fillRect(0, 0, w, fy);
    ctx.fillRect(0, fy + frameH, w, h - (fy + frameH));
  }
  if (fx > 1) {
    ctx.fillRect(0, fy, fx, frameH);
    ctx.fillRect(fx + frameW, fy, w - (fx + frameW), frameH);
  }
  ctx.strokeStyle = 'rgba(229, 169, 59, 0.78)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(fx + 0.5, fy + 0.5, frameW - 1, frameH - 1);
  ctx.setLineDash([]);
  ctx.fillStyle = '#E5A93B';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('2.39:1 SCOPE', fx + 8, Math.max(12, fy + 14));
  ctx.restore();
}

function drawSpiritLevel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rollDegrees: number
): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const halfLen = Math.min(w, h) * 0.16;
  const isLevel = Math.abs(rollDegrees) <= 1.0;

  ctx.save();
  // Fixed outer reference wings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - halfLen - 20, cy);
  ctx.lineTo(cx - halfLen - 6, cy);
  ctx.moveTo(cx + halfLen + 6, cy);
  ctx.lineTo(cx + halfLen + 20, cy);
  ctx.stroke();

  // Tilted horizon bar
  ctx.translate(cx, cy);
  ctx.rotate((rollDegrees * Math.PI) / 180);
  ctx.strokeStyle = isLevel ? '#E5A93B' : '#F8FAFC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-halfLen, 0);
  ctx.lineTo(-14, 0);
  ctx.moveTo(14, 0);
  ctx.lineTo(halfLen, 0);
  ctx.stroke();
  ctx.restore();
}

function drawCinemaPixelAssists(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  zebra92: boolean,
  focusPeaking: boolean
): void {
  // Sample on a 2px stride for fast, smooth 60fps overlay rendering
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const stride = 2;
  const peakThreshold = 48;
  const zebraThreshold = 234; // ~92% IRE

  for (let y = 1; y < h - 1; y += stride) {
    for (let x = 1; x < w - 1; x += stride) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      if (zebra92 && luma >= zebraThreshold) {
        if (((x + y) >> 2) % 2 === 0) {
          data[idx] = 225;
          data[idx + 1] = 29;
          data[idx + 2] = 72;
          data[idx + 3] = 255;
          continue;
        }
      }

      if (focusPeaking) {
        const idxR = (y * w + Math.min(w - 1, x + 2)) * 4;
        const idxD = (Math.min(h - 1, y + 2) * w + x) * 4;
        const lumaR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
        const lumaD = 0.299 * data[idxD] + 0.587 * data[idxD + 1] + 0.114 * data[idxD + 2];
        const grad = Math.abs(luma - lumaR) + Math.abs(luma - lumaD);
        if (grad > peakThreshold) {
          data[idx] = 229;
          data[idx + 1] = 169;
          data[idx + 2] = 59;
          data[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Computes 64-bin Luma + RGB histogram & shadow/highlight clipping percentages from any canvas.
 */
export function analyzeCanvasHistogram(
  sourceCanvas: HTMLCanvasElement,
  scratchCanvas: HTMLCanvasElement
): HistogramMetrics {
  const sw = 96;
  const sh = 64;
  if (scratchCanvas.width !== sw) scratchCanvas.width = sw;
  if (scratchCanvas.height !== sh) scratchCanvas.height = sh;

  const sctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  const luma = new Uint16Array(64);
  const rBins = new Uint16Array(64);
  const gBins = new Uint16Array(64);
  const bBins = new Uint16Array(64);

  if (!sctx) {
    return { luma, r: rBins, g: gBins, b: bBins, shadowClipPct: 0, highlightClipPct: 0 };
  }

  sctx.drawImage(sourceCanvas, 0, 0, sw, sh);
  const data = sctx.getImageData(0, 0, sw, sh).data;
  const totalPixels = sw * sh;
  let shadowClip = 0;
  let highlightClip = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

    rBins[r >> 2] += 1;
    gBins[g >> 2] += 1;
    bBins[b >> 2] += 1;
    luma[y >> 2] += 1;

    if (y <= 10) shadowClip += 1;
    if (y >= 246) highlightClip += 1;
  }

  return {
    luma,
    r: rBins,
    g: gBins,
    b: bBins,
    shadowClipPct: Number(((shadowClip / totalPixels) * 100).toFixed(1)),
    highlightClipPct: Number(((highlightClip / totalPixels) * 100).toFixed(1)),
  };
}
