import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Printer,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  PHOTO_PRESETS,
  TARGET_KB_OPTIONS,
  buildOutputFilename,
  calculateSavingsPercent,
  formatBytes,
  processImageLocally,
  type CropAnchor,
  type OutputFormat,
  type PhotoPreset,
  type ProcessedResult,
} from "./lib/imageProcessor";
import { calculate4RLayout, download4RPrintSheet } from "./lib/printSheet";

interface LoadedSource {
  fileName: string;
  fileSize: number;
  url: string;
  img: HTMLImageElement;
  width: number;
  height: number;
}

function createSyntheticDemoFile(): Promise<File> {
  return new Promise((resolve, reject) => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 1600;
    const ctx = c.getContext("2d");
    if (!ctx) return reject(new Error("Canvas unavailable"));

    // Classic Indonesian red pas-foto studio backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, 1600);
    grad.addColorStop(0, "#C81E1E");
    grad.addColorStop(1, "#991B1B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 1600);

    // Subtle studio lighting vignette
    const rad = ctx.createRadialGradient(600, 620, 120, 600, 620, 860);
    rad.addColorStop(0, "rgba(255,255,255,0.16)");
    rad.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 1200, 1600);

    // Stylized formal portrait silhouette (blazer + white collar + head)
    ctx.fillStyle = "#18181B";
    ctx.beginPath();
    ctx.ellipse(600, 1520, 440, 390, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(500, 1140);
    ctx.lineTo(600, 1340);
    ctx.lineTo(700, 1140);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#E7B897";
    ctx.fillRect(540, 960, 120, 190);
    ctx.beginPath();
    ctx.ellipse(600, 720, 190, 240, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#18181B";
    ctx.beginPath();
    ctx.ellipse(600, 560, 198, 125, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("CONTOH PAS FOTO STUDIO (1200×1600)", 600, 1510);

    c.toBlob(
      (blob) => {
        if (!blob) return reject(new Error("Gagal membuat foto contoh"));
        resolve(new File([blob], "contoh-pas-foto-studio.png", { type: "image/png" }));
      },
      "image/png"
    );
  });
}

export default function App() {
  const [source, setSource] = useState<LoadedSource | null>(null);
  const [dragging, setDragging] = useState(false);

  const [preset, setPreset] = useState<PhotoPreset>(PHOTO_PRESETS[0]);
  const [format, setFormat] = useState<OutputFormat>(PHOTO_PRESETS[0].defaultFormat);
  const [targetKb, setTargetKb] = useState<number>(PHOTO_PRESETS[0].defaultTargetKb);
  const [manualQuality, setManualQuality] = useState<number>(0.85);
  const [debouncedQuality, setDebouncedQuality] = useState<number>(0.85);
  const [anchor, setAnchor] = useState<CropAnchor>("top");
  const [zoom, setZoom] = useState<number>(1);
  const [debouncedZoom, setDebouncedZoom] = useState<number>(1);
  const [rotationDeg, setRotationDeg] = useState<number>(0);

  const [result, setResult] = useState<ProcessedResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevResultUrlRef = useRef<string | null>(null);
  const prevSourceUrlRef = useRef<string | null>(null);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (prevResultUrlRef.current) URL.revokeObjectURL(prevResultUrlRef.current);
      if (prevSourceUrlRef.current) URL.revokeObjectURL(prevSourceUrlRef.current);
    };
  }, []);

  // Debounce continuous sliders (120ms) for silky-smooth performance on mobile
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuality(manualQuality);
      setDebouncedZoom(zoom);
    }, 120);
    return () => clearTimeout(t);
  }, [manualQuality, zoom]);

  // Re-process image locally whenever source or settings change
  useEffect(() => {
    if (!source) {
      setResult(null);
      return;
    }

    let cancelled = false;
    setProcessing(true);
    setError(null);

    processImageLocally(source.img, {
      preset,
      format,
      targetKb,
      manualQuality: debouncedQuality,
      anchor,
      zoom: debouncedZoom,
      rotationDeg,
    })
      .then((res) => {
        if (cancelled) {
          URL.revokeObjectURL(res.url);
          return;
        }
        if (prevResultUrlRef.current) {
          URL.revokeObjectURL(prevResultUrlRef.current);
        }
        prevResultUrlRef.current = res.url;
        setResult(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Gagal memproses gambar");
        }
      })
      .finally(() => {
        if (!cancelled) setProcessing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, preset, format, targetKb, debouncedQuality, anchor, debouncedZoom, rotationDeg]);

  function loadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Format file tidak didukung. Pilih gambar JPG, PNG, atau WebP.");
      return;
    }
    setError(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (prevSourceUrlRef.current) {
        URL.revokeObjectURL(prevSourceUrlRef.current);
      }
      prevSourceUrlRef.current = url;
      setRotationDeg(0);
      setSource({
        fileName: file.name,
        fileSize: file.size,
        url,
        img,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Gagal membaca file gambar. Coba file lain.");
    };
    img.src = url;
  }

  function handlePresetSelect(next: PhotoPreset) {
    setPreset(next);
    setFormat(next.defaultFormat);
    setTargetKb(next.defaultTargetKb);
  }

  async function handleTryDemo() {
    try {
      const demoFile = await createSyntheticDemoFile();
      loadFile(demoFile);
    } catch {
      setError("Gagal membuat foto contoh.");
    }
  }

  function handleDownload() {
    if (!result || !source) return;
    const link = document.createElement("a");
    link.href = result.url;
    link.download = buildOutputFilename(source.fileName, preset.id, format);
    link.click();
  }

  function handleClear() {
    if (prevSourceUrlRef.current) URL.revokeObjectURL(prevSourceUrlRef.current);
    if (prevResultUrlRef.current) URL.revokeObjectURL(prevResultUrlRef.current);
    prevSourceUrlRef.current = null;
    prevResultUrlRef.current = null;
    setSource(null);
    setResult(null);
    setRotationDeg(0);
    setError(null);
  }

  const isPasFotoPreset =
    preset.id === "cpns" || preset.id === "3x4" || preset.id === "4x6" || preset.id === "2x3";
  const sheetCount =
    isPasFotoPreset && result ? calculate4RLayout(result.width, result.height).count : 0;

  async function handleDownload4R() {
    if (!result || !source) return;
    try {
      await download4RPrintSheet(result.url, result.width, result.height, preset.id, source.fileName);
    } catch {
      setError("Gagal menyusun lembar cetak 4R.");
    }
  }

  const savingsPct =
    source && result ? calculateSavingsPercent(source.fileSize, result.blob.size) : 0;

  return (
    <div className="min-h-screen bg-[#F4F3F0] text-[#18181B]">
      {/* Studio Darkroom Header */}
      <header className="sticky top-0 z-30 border-b border-black/15 bg-[#18181B] text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-lg" />
            <div>
              <span className="font-display block text-base font-bold tracking-tight leading-none sm:text-lg">
                KemasFoto
              </span>
              <span className="hidden text-[11px] text-zinc-400 sm:block">
                Kompres &amp; Pas Foto CPNS / Lamaran
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>100% Lokal · Tanpa Upload</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
            e.target.value = "";
          }}
        />

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        {!source ? (
          /* Initial Upload Dropzone View */
          <section className="mx-auto max-w-2xl space-y-6 py-4 sm:py-8">
            <div className="text-center space-y-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
                Kompres Foto &lt; 200 KB &amp; Crop Pas Foto Seketika
              </h1>
              <p className="text-sm text-zinc-600">
                Siapkan pas foto CPNS/SSCASN, 3×4, 4×6, atau konversi ke WebP langsung di browsermu. Foto pribadimu tidak pernah dikirim ke server mana pun.
              </p>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) loadFile(f);
              }}
              className={`flex flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-white p-8 text-center transition-colors sm:p-12 ${
                dragging
                  ? "border-[#1D4ED8] bg-blue-50/40"
                  : "border-zinc-300 hover:border-zinc-500"
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F3F0] text-[#1D4ED8]">
                <Upload className="h-6 w-6" />
              </div>
              <p className="font-display mt-4 text-base font-bold text-[#18181B]">
                Tarik &amp; lepas foto di sini, atau pilih dari perangkat
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Mendukung JPG, PNG, dan WebP · Diproses instan lewat HTML5 Canvas
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-xs font-bold text-white transition-colors active:scale-95 hover:bg-blue-800"
                >
                  <ImagePlus className="h-4 w-4" />
                  Pilih Foto
                </button>
                <button
                  type="button"
                  onClick={handleTryDemo}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-zinc-300 bg-[#F4F3F0] px-4 text-xs font-bold text-[#18181B] transition-colors active:scale-95 hover:bg-zinc-200"
                >
                  <Sparkles className="h-4 w-4 text-[#1D4ED8]" />
                  Coba Foto Contoh
                </button>
              </div>
            </div>

            {/* Quick Preset Overview Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {PHOTO_PRESETS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-3.5"
                >
                  <p className="font-display text-xs font-bold text-[#18181B]">{p.label}</p>
                  <p className="font-mono-tech mt-0.5 text-[11px] font-bold text-[#1D4ED8]">
                    {p.badge}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          /* Active Split-View Studio Editor */
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
            {/* LEFT: Studio Controls */}
            <aside className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-5">
              {/* 1. Preset Ukuran */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  1. Preset Ukuran Resmi
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PHOTO_PRESETS.map((p) => {
                    const active = preset.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handlePresetSelect(p)}
                        className={`rounded-xl border p-2.5 text-left transition-all active:scale-[0.98] ${
                          active
                            ? "border-[#1D4ED8] bg-blue-50/70 ring-1 ring-[#1D4ED8]"
                            : "border-zinc-200 bg-[#F4F3F0]/60 hover:border-zinc-400"
                        }`}
                      >
                        <span className="font-display block text-xs font-bold text-[#18181B]">
                          {p.label}
                        </span>
                        <span className="font-mono-tech block text-[10px] font-bold text-[#1D4ED8]">
                          {p.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-zinc-500">{preset.description}</p>
              </div>

              {/* 2. Target Ukuran File */}
              <div className="space-y-2 border-t border-zinc-100 pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  2. Target Ukuran File
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TARGET_KB_OPTIONS.map((opt) => (
                    <button
                      key={opt.kb}
                      type="button"
                      disabled={format === "image/png" && opt.kb > 0}
                      onClick={() => setTargetKb(opt.kb)}
                      className={`min-h-8 rounded-lg border px-2.5 font-mono-tech text-[11px] font-bold transition-colors disabled:opacity-35 ${
                        targetKb === opt.kb
                          ? "border-[#18181B] bg-[#18181B] text-white"
                          : "border-zinc-200 bg-[#F4F3F0] text-zinc-700 hover:border-zinc-400"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {(targetKb === 0 || format === "image/png") && format !== "image/png" && (
                  <label className="block pt-1 space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-zinc-500">Kualitas Manual</span>
                      <span className="font-mono-tech text-[#18181B]">
                        {Math.round(manualQuality * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={manualQuality}
                      onChange={(e) => setManualQuality(Number(e.target.value))}
                      className="w-full accent-[#1D4ED8]"
                    />
                  </label>
                )}
              </div>

              {/* 3. Format Output */}
              <div className="space-y-2 border-t border-zinc-100 pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  3. Format File
                </span>
                <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                  {(
                    [
                      { id: "image/jpeg", label: "JPG" },
                      { id: "image/webp", label: "WebP" },
                      { id: "image/png", label: "PNG" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFormat(f.id)}
                      className={`min-h-9 rounded-xl border transition-colors ${
                        format === f.id
                          ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                          : "border-zinc-200 bg-[#F4F3F0] text-zinc-700"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Fokus Crop & Rotasi */}
              <div className="space-y-2 border-t border-zinc-100 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    4. Posisi Crop &amp; Putar
                  </span>
                  <button
                    type="button"
                    onClick={() => setRotationDeg((r) => (r + 90) % 360)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-[#F4F3F0] px-2.5 text-[11px] font-bold text-[#18181B] hover:border-zinc-400"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Putar 90°
                  </button>
                </div>

                {preset.width !== null && (
                  <>
                    <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                      {(
                        [
                          { id: "top", label: "Kepala (Atas)" },
                          { id: "center", label: "Tengah" },
                          { id: "bottom", label: "Bawah" },
                        ] as const
                      ).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setAnchor(a.id)}
                          className={`min-h-9 rounded-xl border px-2 transition-colors ${
                            anchor === a.id
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-[#F4F3F0] text-zinc-700"
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>

                    <label className="block pt-1 space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-zinc-500">Zoom Framing</span>
                        <span className="font-mono-tech text-[#18181B]">{zoom.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={2}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-[#1D4ED8]"
                      />
                    </label>
                  </>
                )}
              </div>
            </aside>

            {/* RIGHT: Live Print-Sheet Preview & Before/After Telemetry */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 space-y-5">
              {/* Before vs After Size Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-zinc-200 bg-[#F4F3F0] p-3">
                  <p className="text-[11px] font-semibold text-zinc-500">Foto Asli</p>
                  <p className="font-mono-tech mt-0.5 text-sm font-bold text-[#18181B]">
                    {formatBytes(source.fileSize)}
                  </p>
                  <p className="font-mono-tech text-[10px] text-zinc-500">
                    {source.width} × {source.height} px
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-semibold text-emerald-800">Hasil KemasFoto</p>
                  <p className="font-mono-tech mt-0.5 text-sm font-bold text-emerald-900">
                    {result ? formatBytes(result.blob.size) : "..."}
                  </p>
                  <p className="font-mono-tech text-[10px] text-emerald-700">
                    {result ? `${result.width} × ${result.height} px` : "Memproses"}
                  </p>
                </div>

                <div className="col-span-2 flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F4F3F0] p-3 sm:col-span-1 sm:flex-col sm:items-start sm:justify-center">
                  <p className="text-[11px] font-semibold text-zinc-500">Status &amp; Hemat</p>
                  {result ? (
                    <div className="flex items-center gap-1.5 sm:mt-0.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span className="font-mono-tech text-xs font-bold text-emerald-700">
                        {savingsPct > 0 ? `Hemat ${savingsPct}%` : "Siap Unduh"}
                      </span>
                    </div>
                  ) : (
                    <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
                  )}
                  {result && targetKb > 0 && (
                    <span className="font-mono-tech text-[10px] text-zinc-500">
                      {result.hitTarget ? `✓ Lolos ≤ ${targetKb} KB` : `Min. kualitas tercapai`}
                    </span>
                  )}
                </div>
              </div>

              {/* Studio Preview Canvas */}
              <div className="relative flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-200 bg-[#F4F3F0] p-6">
                {processing && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/70">
                    <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8]" />
                  </div>
                )}
                {result && (
                  <img
                    src={result.url}
                    alt="Pratinjau hasil foto"
                    className="max-h-[400px] rounded-lg border border-black/10 object-contain shadow-md"
                  />
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-zinc-600 shadow-2xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Metadata EXIF &amp; GPS lokasi otomatis dibersihkan
                </span>
              </div>

              {/* Download & Print Sheet Actions */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!result || processing}
                  onClick={handleDownload}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-xs font-bold text-white transition-colors active:scale-95 hover:bg-blue-800 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                  Unduh Hasil ({result ? formatBytes(result.blob.size) : "..."})
                </button>

                {isPasFotoPreset && sheetCount > 0 && (
                  <button
                    type="button"
                    disabled={!result || processing}
                    onClick={handleDownload4R}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-xs font-bold text-white transition-colors active:scale-95 hover:bg-zinc-800 disabled:opacity-40"
                    title="Susun otomatis beberapa pas foto di 1 lembar kertas 4R (300 DPI) siap cetak"
                  >
                    <Printer className="h-4 w-4 text-blue-400" />
                    Lembar 4R ({sheetCount} Foto)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 text-xs font-bold text-[#18181B] hover:bg-[#F4F3F0]"
                >
                  <ImagePlus className="h-4 w-4" />
                  Ganti Foto
                </button>

                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-500 hover:border-red-300 hover:text-red-600"
                  aria-label="Hapus foto"
                  title="Hapus foto"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
