/** Browser-only helpers that turn a signature into a transparent PNG data URL. */

export const SIGNATURE_INK = "#1e1b4b";

export function textToSignaturePng(text: string) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const family = getComputedStyle(document.body).getPropertyValue("--font-script") || "cursive";
  const font = `64px ${family}`;
  ctx.font = font;
  c.width = Math.max(Math.ceil(ctx.measureText(text).width) + 24, 60);
  c.height = 96;
  ctx.font = font; // resizing the canvas resets its state
  ctx.fillStyle = SIGNATURE_INK;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 12, 50);
  return c.toDataURL("image/png");
}

/** Crops a drawn canvas to its ink so the stamp fills the field. */
export function cropCanvasToPng(source: HTMLCanvasElement, pad = 8) {
  const { data, width, height } = source.getContext("2d")!.getImageData(0, 0, source.width, source.height);
  let minX = width, minY = height, maxX = 0, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX) return null;
  const out = document.createElement("canvas");
  out.width = maxX - minX + pad * 2;
  out.height = maxY - minY + pad * 2;
  out.getContext("2d")!.drawImage(source, minX - pad, minY - pad, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
