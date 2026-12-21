export type OutputFormat = "image/jpeg" | "image/webp" | "image/png";
export type CropAnchor = "top" | "center" | "bottom";

export interface PhotoPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  width: number | null; // null = keep original aspect ratio
  height: number | null;
  defaultTargetKb: number; // 0 = manual quality
  defaultFormat: OutputFormat;
}

export const PHOTO_PRESETS: PhotoPreset[] = [
  {
    id: "cpns",
    label: "CPNS / SSCASN",
    badge: "4×6 · < 200 KB",
    description: "Standar unggah pas foto SSCASN (472×709 px, JPG ≤ 200 KB)",
    width: 472,
    height: 709,
    defaultTargetKb: 200,
    defaultFormat: "image/jpeg",
  },
  {
    id: "3x4",
    label: "Pas Foto 3×4",
    badge: "354 × 472 px",
    description: "Rasio resmi 3:4 cetak 300 DPI untuk ijazah & lamaran",
    width: 354,
    height: 472,
    defaultTargetKb: 200,
    defaultFormat: "image/jpeg",
  },
  {
    id: "4x6",
    label: "Pas Foto 4×6",
    badge: "472 × 709 px",
    description: "Rasio resmi 2:3 cetak 300 DPI untuk berkas administrasi",
    width: 472,
    height: 709,
    defaultTargetKb: 300,
    defaultFormat: "image/jpeg",
  },
  {
    id: "2x3",
    label: "Pas Foto 2×3",
    badge: "236 × 354 px",
    description: "Ukuran ringkas untuk kartu pelajar, KTP, atau buku nikah",
    width: 236,
    height: 354,
    defaultTargetKb: 150,
    defaultFormat: "image/jpeg",
  },
  {
    id: "linkedin",
    label: "Profil LinkedIn",
    badge: "800 × 800 px",
    description: "Rasio persegi 1:1 tajam untuk profil LinkedIn & CV",
    width: 800,
    height: 800,
    defaultTargetKb: 300,
    defaultFormat: "image/webp",
  },
  {
    id: "original",
    label: "Bebas / Asli",
    badge: "Rasio Asli",
    description: "Pertahankan rasio asli foto, cukup kompres atau konversi WebP",
    width: null,
    height: null,
    defaultTargetKb: 500,
    defaultFormat: "image/webp",
  },
];

export const TARGET_KB_OPTIONS = [
  { kb: 100, label: "< 100 KB" },
  { kb: 200, label: "< 200 KB (CPNS)" },
  { kb: 500, label: "< 500 KB" },
  { kb: 1000, label: "< 1 MB" },
  { kb: 0, label: "Manual" },
];

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Pure object-cover crop calculator supporting top (head-safe), center, bottom anchor and zoom (1.0 - 2.0).
 */
export function calculateCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  anchor: CropAnchor = "top",
  zoom = 1
): CropRect {
  const safeZoom = Math.max(1, Math.min(2.5, zoom));
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  let baseW = srcW;
  let baseH = srcH;
  if (srcRatio > dstRatio) {
    baseW = srcH * dstRatio;
  } else if (srcRatio < dstRatio) {
    baseH = srcW / dstRatio;
  }

  const sw = Math.max(1, Math.round(baseW / safeZoom));
  const sh = Math.max(1, Math.round(baseH / safeZoom));
  const sx = Math.max(0, Math.round((srcW - sw) / 2));

  const leftoverY = Math.max(0, srcH - sh);
  const sy =
    anchor === "top"
      ? Math.round(leftoverY * 0.12)
      : anchor === "bottom"
      ? leftoverY
      : Math.round(leftoverY / 2);

  return { sx, sy, sw, sh };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function calculateSavingsPercent(originalBytes: number, outputBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Math.round(((originalBytes - outputBytes) / originalBytes) * 100);
}

export function buildOutputFilename(
  originalName: string,
  presetId: string,
  format: OutputFormat
): string {
  const base = originalName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "foto";
  const ext = format === "image/webp" ? "webp" : format === "image/png" ? "png" : "jpg";
  return `${base}-${presetId}.${ext}`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Browser gagal mengekspor gambar dari Canvas"));
      },
      format,
      quality
    );
  });
}

export interface ProcessOptions {
  preset: PhotoPreset;
  format: OutputFormat;
  targetKb: number; // 0 = use manualQuality
  manualQuality: number; // 0.1 - 1.0
  anchor: CropAnchor;
  zoom: number; // 1.0 - 2.0
  rotationDeg: number; // 0, 90, 180, 270
}

export interface ProcessedResult {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  usedQuality: number;
  hitTarget: boolean;
}

function renderToCanvas(
  sourceDrawable: CanvasImageSource,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  format: OutputFormat,
  anchor: CropAnchor,
  zoom: number
): HTMLCanvasElement {
  const outCanvas = document.createElement("canvas");
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (format === "image/jpeg") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, dstW, dstH);
  }

  const crop = calculateCoverCrop(srcW, srcH, dstW, dstH, anchor, zoom);
  ctx.drawImage(sourceDrawable, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dstW, dstH);
  return outCanvas;
}

async function binarySearchTarget(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  maxBytes: number
): Promise<{ blob: Blob; quality: number; hit: boolean }> {
  const highBlob = await canvasToBlob(canvas, format, 0.94);
  if (highBlob.size <= maxBytes) {
    return { blob: highBlob, quality: 0.94, hit: true };
  }

  let low = 0.15;
  let high = 0.94;
  let bestBlob: Blob | null = null;
  let bestQuality = low;

  for (let i = 0; i < 7; i++) {
    const mid = Number(((low + high) / 2).toFixed(3));
    const candidate = await canvasToBlob(canvas, format, mid);
    if (candidate.size <= maxBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (bestBlob) {
    return { blob: bestBlob, quality: bestQuality, hit: true };
  }

  const smallest = await canvasToBlob(canvas, format, 0.15);
  return { blob: smallest, quality: 0.15, hit: smallest.size <= maxBytes };
}

export async function processImageLocally(
  img: HTMLImageElement,
  options: ProcessOptions
): Promise<ProcessedResult> {
  const { preset, format, targetKb, manualQuality, anchor, zoom, rotationDeg } = options;

  // Step 1: Normalize rotation onto a source canvas if rotated
  const rot = ((rotationDeg % 360) + 360) % 360;
  const swapAxes = rot === 90 || rot === 270;
  const srcW = swapAxes ? img.naturalHeight : img.naturalWidth;
  const srcH = swapAxes ? img.naturalWidth : img.naturalHeight;

  let sourceDrawable: CanvasImageSource = img;
  if (rot !== 0) {
    const rotCanvas = document.createElement("canvas");
    rotCanvas.width = srcW;
    rotCanvas.height = srcH;
    const rCtx = rotCanvas.getContext("2d");
    if (!rCtx) throw new Error("Canvas context tidak tersedia");
    rCtx.translate(srcW / 2, srcH / 2);
    rCtx.rotate((rot * Math.PI) / 180);
    rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    sourceDrawable = rotCanvas;
  }

  // Step 2: Compute output dimensions
  let dstW = preset.width ?? srcW;
  let dstH = preset.height ?? srcH;

  if (preset.width === null && preset.height === null) {
    const maxDim = 2000;
    if (dstW > maxDim || dstH > maxDim) {
      const scale = maxDim / Math.max(dstW, dstH);
      dstW = Math.round(dstW * scale);
      dstH = Math.round(dstH * scale);
    }
  }

  // Step 3: Encode (Manual / PNG)
  if (format === "image/png" || targetKb <= 0) {
    const outCanvas = renderToCanvas(sourceDrawable, srcW, srcH, dstW, dstH, format, anchor, zoom);
    const q = format === "image/png" ? undefined : manualQuality;
    const blob = await canvasToBlob(outCanvas, format, q);
    return {
      blob,
      url: URL.createObjectURL(blob),
      width: dstW,
      height: dstH,
      usedQuality: q ?? 1,
      hitTarget: targetKb <= 0 ? true : blob.size <= targetKb * 1024,
    };
  }

  // Step 4: Binary search quality + Auto-Downscale fallback for stubborn 4K photos in "original" mode
  const maxBytes = targetKb * 1024;
  let currentW = dstW;
  let currentH = dstH;
  const maxPasses = preset.width === null ? 4 : 1;
  let lastAttempt: { blob: Blob; quality: number; hit: boolean } | null = null;

  for (let pass = 0; pass < maxPasses; pass++) {
    const canvas = renderToCanvas(sourceDrawable, srcW, srcH, currentW, currentH, format, anchor, zoom);
    const attempt = await binarySearchTarget(canvas, format, maxBytes);
    lastAttempt = attempt;
    if (attempt.hit) {
      return {
        blob: attempt.blob,
        url: URL.createObjectURL(attempt.blob),
        width: currentW,
        height: currentH,
        usedQuality: attempt.quality,
        hitTarget: true,
      };
    }
    currentW = Math.max(320, Math.round(currentW * 0.8));
    currentH = Math.max(320, Math.round(currentH * 0.8));
  }

  const finalBlob = lastAttempt!.blob;
  return {
    blob: finalBlob,
    url: URL.createObjectURL(finalBlob),
    width: currentW,
    height: currentH,
    usedQuality: lastAttempt!.quality,
    hitTarget: finalBlob.size <= maxBytes,
  };
}
