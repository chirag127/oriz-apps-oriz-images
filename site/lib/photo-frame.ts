// Pure framing math for the passport and exam photo sizer. No DOM, unit-tested.
import { type CropRect, centerCoverCrop, clampCrop } from './image-math';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Crop rect in source pixels for a target box, with zoom (1 = cover fit, up to 4) and a framing offset
 * (-0.5 to 0.5 on each axis, 0 = centered).
 */
export function zoomCrop(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  zoom = 1,
  offsetX = 0,
  offsetY = 0,
): CropRect {
  const base = centerCoverCrop(imgW, imgH, targetW, targetH);
  if (base.width === 0 || base.height === 0) return base;
  const z = clamp(zoom, 1, 4);
  const cropW = Math.max(1, Math.round(base.width / z));
  const cropH = Math.max(1, Math.round(base.height / z));
  const x = Math.round((imgW - cropW) * (0.5 + clamp(offsetX, -0.5, 0.5)));
  const y = Math.round((imgH - cropH) * (0.5 + clamp(offsetY, -0.5, 0.5)));
  return clampCrop(x, y, cropW, cropH, imgW, imgH);
}

export interface SheetLayout {
  readonly cols: number;
  readonly rows: number;
  readonly photoW: number;
  readonly photoH: number;
  readonly cells: readonly { readonly x: number; readonly y: number }[];
}

/** A 4 x 6 inch sheet at 300 DPI is 1800 x 1200 px. */
export const PRINT_SHEET = { width: 1800, height: 1200, dpi: 300 } as const;

/** Size of one photo on the print sheet, keeping its physical size: pixels at `dpi` rescaled to 300 DPI. */
export function photoSizeOnSheet(widthPx: number, heightPx: number, dpi: number): { w: number; h: number } {
  if (dpi <= 0) return { w: widthPx, h: heightPx };
  const ratio = PRINT_SHEET.dpi / dpi;
  return { w: Math.max(1, Math.round(widthPx * ratio)), h: Math.max(1, Math.round(heightPx * ratio)) };
}

/** Grid of photos centered on a sheet, with `gap` pixels between photos and around the edge. */
export function printSheetLayout(
  photoW: number,
  photoH: number,
  sheetW: number = PRINT_SHEET.width,
  sheetH: number = PRINT_SHEET.height,
  gap = 24,
): SheetLayout {
  if (photoW <= 0 || photoH <= 0) return { cols: 0, rows: 0, photoW, photoH, cells: [] };
  const cols = Math.max(0, Math.floor((sheetW - gap) / (photoW + gap)));
  const rows = Math.max(0, Math.floor((sheetH - gap) / (photoH + gap)));
  const usedW = cols * photoW + (cols - 1) * gap;
  const usedH = rows * photoH + (rows - 1) * gap;
  const startX = Math.round((sheetW - usedW) / 2);
  const startY = Math.round((sheetH - usedH) / 2);
  const cells: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      cells.push({ x: startX + c * (photoW + gap), y: startY + r * (photoH + gap) });
    }
  }
  return { cols, rows, photoW, photoH, cells };
}
