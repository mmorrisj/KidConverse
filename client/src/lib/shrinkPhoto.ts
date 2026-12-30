/** Longest side, in pixels, of a photo after shrinking. Plenty to read handwriting. */
export const MAX_PHOTO_SIDE = 1600;

/** The size a picture is drawn at so that its longest side is at most `maxSide`. Never enlarges. */
export function fitWithin(width: number, height: number, maxSide: number = MAX_PHOTO_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Turns a photo into a modest-sized JPEG before it is uploaded. Tablet cameras
 * produce very large files, and iPads often produce HEIC, which the tutor
 * cannot read. If the browser cannot do it, the original is returned as it is.
 */
export async function shrinkPhoto(photo: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(photo);
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return photo;
    // JPEG has no see-through parts; put white behind the picture, not black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return jpeg ?? photo;
  } catch {
    return photo;
  }
}
