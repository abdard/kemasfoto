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
 * Pure object-cover crop calculator supporting top (head-safe), center, and bottom anchor.
 */
export function calculateCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  anchor: CropAnchor = "top"
): CropRect {
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  if (Math.abs(srcRatio - dstRatio) < 0.001) {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH };
  }

  if (srcRatio > dstRatio) {
    // Source is wider than target -> crop horizontally centered
    const sw = Math.round(srcH * dstRatio);
    const sx = Math.round((srcW - sw) / 2);
    return { sx, sy: 0, sw, sh: srcH };
  }

  // Source is taller than target -> crop vertically using anchor
  const sh = Math.round(srcW / dstRatio);
  const leftover = srcH - sh;
  const sy =
    anchor === "top"
      ? Math.round(leftover * 0.12) // slight headroom margin
      : anchor === "bottom"
      ? leftover
      : Math.round(leftover / 2);
  return { sx: 0, sy, sw: srcW, sh };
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

export async function processImageLocally(
  img: HTMLImageElement,
  options: ProcessOptions
): Promise<ProcessedResult> {
  const { preset, format, targetKb, manualQuality, anchor, rotationDeg } = options;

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

  // For "original" mode, cap huge phone photos at 2000px longest side for fast compression
  if (preset.width === null && preset.height === null) {
    const maxDim = 2000;
    if (dstW > maxDim || dstH > maxDim) {
      const scale = maxDim / Math.max(dstW, dstH);
      dstW = Math.round(dstW * scale);
      dstH = Math.round(dstH * scale);
    }
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Fill solid white background for JPEG so transparent PNGs never turn black
  if (format === "image/jpeg") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, dstW, dstH);
  }

  const crop = calculateCoverCrop(srcW, srcH, dstW, dstH, anchor);
  ctx.drawImage(sourceDrawable, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dstW, dstH);

  // Step 3: Encode (Binary search quality when targetKb > 0 on lossy formats)
  if (format === "image/png" || targetKb <= 0) {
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

  const maxBytes = targetKb * 1024;
  // Quick check at high quality first
  const highBlob = await canvasToBlob(outCanvas, format, 0.94);
  if (highBlob.size <= maxBytes) {
    return {
      blob: highBlob,
      url: URL.createObjectURL(highBlob),
      width: dstW,
      height: dstH,
      usedQuality: 0.94,
      hitTarget: true,
    };
  }

  // Binary search quality in [0.12, 0.94] (7 iterations -> ~0.6% precision)
  let low = 0.12;
  let high = 0.94;
  let bestBlob: Blob | null = null;
  let bestQuality = low;

  for (let i = 0; i < 7; i++) {
    const mid = Number(((low + high) / 2).toFixed(3));
    const candidate = await canvasToBlob(outCanvas, format, mid);
    if (candidate.size <= maxBytes) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (!bestBlob) {
    const smallest = await canvasToBlob(outCanvas, format, 0.12);
    return {
      blob: smallest,
      url: URL.createObjectURL(smallest),
      width: dstW,
      height: dstH,
      usedQuality: 0.12,
      hitTarget: smallest.size <= maxBytes,
    };
  }

  return {
    blob: bestBlob,
    url: URL.createObjectURL(bestBlob),
    width: dstW,
    height: dstH,
    usedQuality: bestQuality,
    hitTarget: true,
  };
}
