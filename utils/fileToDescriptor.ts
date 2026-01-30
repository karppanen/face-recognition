import { loadFaceApi } from "@/utils/face";

export async function fileToDescriptor(
  file: File,
  opts?: {
    minScore?: number; // default 0.5
    minSize?: number; // default sama dengan MIN_FACE_SIZE (kalau mau)
    returnLandmarks?: boolean;
  }
): Promise<
  { descriptor: number[]; score: number } & (
    | {}
    | {
        /* placeholder */
      }
  )
> {
  const { minScore = 0.5 } = opts || {};

  // Pastikan model loaded (pakai util kamu sendiri)
  const faceapi = await loadFaceApi();

  // Decode gambar → HTMLImageElement atau ImageBitmap, lalu gambar ke canvas
  const imgEl = await fileToImage(file);
  const { canvas } = imageToCanvas(imgEl);

  // Deteksi wajah + descriptor
  const det = await faceapi
    .detectSingleFace(canvas)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!det) throw new Error("No face detected");
  const score = det.detection?.score ?? 0;

  if (score < minScore) {
    throw new Error(`Face quality too low (score=${score.toFixed(2)})`);
  }

  return { descriptor: Array.from(det.descriptor), score };
}

// ---------- helpers ----------
async function fileToImage(file: File): Promise<HTMLImageElement> {
  // Coba pakai createImageBitmap (cepat), fallback ke HTMLImageElement
  if ("createImageBitmap" in window) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not supported");
    ctx.drawImage(bitmap, 0, 0);
    const img = document.createElement("img");
    img.src = canvas.toDataURL("image/png");
    await imageLoaded(img);
    return img;
  } else {
    const url = URL.createObjectURL(file);
    const img = document.createElement("img");
    img.src = url;
    await imageLoaded(img);
    URL.revokeObjectURL(url);
    return img;
  }
}

function imageLoaded(img: HTMLImageElement) {
  return new Promise<void>((resolve, reject) => {
    if (img.complete) return resolve();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to load image"));
  });
}

function imageToCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D not supported");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}
