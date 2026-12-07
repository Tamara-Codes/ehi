// Shared by the browser, which makes previews at upload, and the server, which
// checks them — so no Node or DOM imports at the top level.
export const THUMB_MAX_EDGE = 400;
export const THUMB_MAX_BYTES = 300 * 1024;

// Derived from the original's key rather than sent by the client, so a request
// can't point a report's preview at some other object in the bucket.
export function thumbKeyFor(storageKey: string) {
  return `${storageKey}-thumb`;
}

export function thumbSize(width: number, height: number) {
  const scale = Math.min(1, THUMB_MAX_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

// Browser only. Returns null when the browser can't decode the photo — the
// report must still save, just without a preview.
export async function makeThumbnail(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = thumbSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    if (!context) return null;
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.7));
  } catch {
    return null;
  }
}
