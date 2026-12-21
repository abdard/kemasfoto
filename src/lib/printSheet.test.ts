import { describe, expect, it } from "vitest";
import { calculate4RLayout } from "./printSheet";

describe("4R Print Sheet layout calculator (300 DPI)", () => {
  it("fits 8 copies of 3x4 (354x472 px) on a landscape 4R sheet", () => {
    const layout = calculate4RLayout(354, 472);
    expect(layout.count).toBe(8);
    expect(layout.cols).toBe(4);
    expect(layout.rows).toBe(2);
    expect(layout.sheetWidth).toBe(1800);
    expect(layout.sheetHeight).toBe(1200);
  });

  it("fits 4 copies of 4x6 (472x709 px) on a portrait 4R sheet", () => {
    const layout = calculate4RLayout(472, 709);
    expect(layout.count).toBe(4);
    expect(layout.cols).toBe(2);
    expect(layout.rows).toBe(2);
    expect(layout.sheetWidth).toBe(1200);
    expect(layout.sheetHeight).toBe(1800);
  });
});
