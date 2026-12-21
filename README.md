# KemasFoto

KemasFoto is a 100% client-side photo compressor, Indonesian ID photo cropper (CPNS/SSCASN, 3×4, 4×6, 2×3, LinkedIn), and JPG/PNG/WebP converter built with the browser's native HTML5 Canvas and Blob APIs. No images ever leave your device.

## Features

- **100% Local Privacy**: All resizing, cropping, rotation, and compression run locally in your browser with zero server uploads.
- **Indonesian Official Presets**: One-tap presets for **CPNS / SSCASN (`4×6`, ≤ 200 KB)**, **Pas Foto `3×4` (`354×472`)**, **`4×6` (`472×709`)**, **`2×3` (`236×354`)**, **LinkedIn (`800×800`)**, and **Original Ratio**.
- **Binary-Search Target KB Compressor + Auto-Downscale**: Automatically finds the highest visual quality that fits strictly under `< 100 KB`, `< 200 KB`, `< 500 KB`, or `< 1 MB`, with automatic proportional downscale fallback for dense 4K photos.
- **Head-Safe Crop Anchor, Zoom Framing & Rotation**: Choose `Top (Head)`, `Center`, or `Bottom` framing, fine-tune `1.0×–2.0×` zoom with debounced sliders, rotate 90°, and switch output format between `JPG`, `WebP`, and `PNG` (EXIF/GPS metadata stripped automatically).
- **4R Ready-to-Print Sheet Generator (300 DPI)**: One click tiles **8× `3×4`** or **4× `4×6`** ID photos onto a single `10×15 cm` 4R sheet complete with dashed cutting guides.
- **Built-in Demo Portrait**: Click **Coba Foto Contoh** to test compression and cropping immediately without uploading a personal photo.

## Tech stack

- React 19, Vite 6, TypeScript, Tailwind CSS v4, HTML5 Canvas API, Lucide Icons, Vitest.

## Local setup

```bash
pnpm install
pnpm dev
```

## Verification

```bash
pnpm test
pnpm build
```
