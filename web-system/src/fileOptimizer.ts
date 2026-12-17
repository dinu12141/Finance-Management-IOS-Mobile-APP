/**
 * Optimizes uploaded files client-side before storing in Supabase Storage or Data URLs:
 * - Images (PNG/JPG/HEIC/WebP): caps max dimension at 1600px (crisp A4/HD clarity) and
 *   encodes as WebP/JPEG at high visual quality (0.84), reducing 4-10 MB photos to ~150-300 KB.
 * - Non-images (PDF, etc.): returned untouched if optimization wouldn't shrink them.
 */
export async function optimizeFileForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") {
    return file;
  }

  try {
    const img = await loadImageFromFile(file);
    const maxDim = 1600;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (!width || !height) return file;

    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    // White background in case of transparent PNG converted to JPEG/WebP
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Prefer WebP for best quality-to-size ratio; fallback to JPEG
    const webpBlob = await canvasToBlob(canvas, "image/webp", 0.84);
    const chosenBlob =
      webpBlob && webpBlob.type === "image/webp"
        ? webpBlob
        : await canvasToBlob(canvas, "image/jpeg", 0.84);

    if (!chosenBlob || chosenBlob.size >= file.size) {
      return file;
    }

    const ext = chosenBlob.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([chosenBlob], `${baseName}.${ext}`, {
      type: chosenBlob.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}
