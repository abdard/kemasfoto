export interface PrintSheetLayout {
  sheetWidth: number;
  sheetHeight: number;
  cols: number;
  rows: number;
  count: number;
  gap: number;
  startX: number;
  startY: number;
}

const SHEET_SHORT = 1200; // 4 inch @ 300 DPI (10.16 cm)
const SHEET_LONG = 1800; // 6 inch @ 300 DPI (15.24 cm)
const MARGIN = 44;
const GAP = 26;

function computeFit(
  sheetW: number,
  sheetH: number,
  photoW: number,
  photoH: number
): PrintSheetLayout {
  const usableW = sheetW - MARGIN * 2;
  const usableH = sheetH - MARGIN * 2;
  const cols = Math.max(1, Math.floor((usableW + GAP) / (photoW + GAP)));
  const rows = Math.max(1, Math.floor((usableH + GAP) / (photoH + GAP)));
  const gridW = cols * photoW + (cols - 1) * GAP;
  const gridH = rows * photoH + (rows - 1) * GAP;

  return {
    sheetWidth: sheetW,
    sheetHeight: sheetH,
    cols,
    rows,
    count: cols * rows,
    gap: GAP,
    startX: Math.round((sheetW - gridW) / 2),
    startY: Math.round((sheetH - gridH) / 2),
  };
}

/**
 * Picks portrait (1200x1800) or landscape (1800x1200) 4R sheet orientation
 * to maximize the number of pas-foto prints on a single 4R sheet at 300 DPI.
 */
export function calculate4RLayout(photoW: number, photoH: number): PrintSheetLayout {
  const portrait = computeFit(SHEET_SHORT, SHEET_LONG, photoW, photoH);
  const landscape = computeFit(SHEET_LONG, SHEET_SHORT, photoW, photoH);
  return landscape.count > portrait.count ? landscape : portrait;
}

export async function download4RPrintSheet(
  imageUrl: string,
  photoW: number,
  photoH: number,
  presetId: string,
  originalName: string
): Promise<number> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Gagal memuat gambar untuk lembar 4R"));
    el.src = imageUrl;
  });

  const layout = calculate4RLayout(photoW, photoH);
  const canvas = document.createElement("canvas");
  canvas.width = layout.sheetWidth;
  canvas.height = layout.sheetHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  // White photo paper base
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, layout.sheetWidth, layout.sheetHeight);

  // Tile photos with subtle dashed cutting guides
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      const x = layout.startX + c * (photoW + layout.gap);
      const y = layout.startY + r * (photoH + layout.gap);
      ctx.drawImage(img, x, y, photoW, photoH);

      ctx.save();
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(x - 1, y - 1, photoW + 2, photoH + 2);
      ctx.restore();
    }
  }

  // Tiny footer label at paper edge
  ctx.fillStyle = "#94A3B8";
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(
    `KemasFoto · Lembar Cetak 4R (300 DPI) · ${layout.count} Foto (${presetId.toUpperCase()})`,
    layout.sheetWidth / 2,
    layout.sheetHeight - 14
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal membuat file lembar 4R"))),
      "image/jpeg",
      0.95
    );
  });

  const url = URL.createObjectURL(blob);
  const base = originalName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "pas-foto";
  const link = document.createElement("a");
  link.href = url;
  link.download = `${base}-lembar-4R-${presetId}.jpg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return layout.count;
}
