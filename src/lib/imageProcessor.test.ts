import { describe, expect, it } from "vitest";
import {
  buildOutputFilename,
  calculateCoverCrop,
  calculateSavingsPercent,
  formatBytes,
} from "./imageProcessor";

describe("KemasFoto image geometry & formatting helpers", () => {
  it("crops wide landscape photos horizontally centered for 3x4 portrait", () => {
    const rect = calculateCoverCrop(1600, 1000, 354, 472, "center");
    expect(rect.sy).toBe(0);
    expect(rect.sh).toBe(1000);
    expect(rect.sw).toBe(750);
    expect(rect.sx).toBe(425);
  });

  it("respects top, center, and bottom crop anchors for tall portraits", () => {
    const topCrop = calculateCoverCrop(1000, 2000, 800, 800, "top");
    const centerCrop = calculateCoverCrop(1000, 2000, 800, 800, "center");
    const bottomCrop = calculateCoverCrop(1000, 2000, 800, 800, "bottom");

    expect(topCrop.sy).toBe(120);
    expect(centerCrop.sy).toBe(500);
    expect(bottomCrop.sy).toBe(1000);
  });

  it("halves source crop dimensions cleanly at 2.0x zoom", () => {
    const zoomed = calculateCoverCrop(1000, 1000, 500, 500, "center", 2);
    expect(zoomed).toEqual({ sx: 250, sy: 250, sw: 500, sh: 500 });
  });

  it("formats byte sizes and savings percentages accurately", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(184320)).toBe("180.0 KB");
    expect(formatBytes(2621440)).toBe("2.50 MB");
    expect(calculateSavingsPercent(1000000, 180000)).toBe(82);
  });

  it("builds clean sanitized output filenames with proper extension", () => {
    expect(buildOutputFilename("Foto KTP 2026.png", "cpns", "image/jpeg")).toBe(
      "Foto-KTP-2026-cpns.jpg"
    );
    expect(buildOutputFilename("avatar.jpg", "linkedin", "image/webp")).toBe(
      "avatar-linkedin.webp"
    );
  });
});
