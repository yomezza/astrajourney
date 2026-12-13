// Bound each map layer to roughly one UHD frame and keep hit-testing in CSS pixels.
const maxPixels = 3840 * 2160;
const maxSide = 8192;

export function resizeMapCanvas(canvas, width, height, maxRatio = Infinity) {
  const ratio = Math.min(
    devicePixelRatio || 1,
    maxRatio,
    Math.sqrt(maxPixels / (width * height)),
    maxSide / Math.max(width, height),
  );
  const pixelWidth = Math.max(1, Math.round(width * ratio));
  const pixelHeight = Math.max(1, Math.round(height * ratio));
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  return ratio;
}
