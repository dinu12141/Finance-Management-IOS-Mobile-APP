import { Platform } from "react-native";

/**
 * Optimizes picked images on Web/iPhone Safari PWA so photos/slips/IDs
 * stay crisp (up to 1600px) while shrinking file size by 70-90%.
 */
export async function optimizePickedImage(uriOrDataUrl: string): Promise<string> {
  if (Platform.OS !== "web" || typeof document === "undefined") {
    return uriOrDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = uriOrDataUrl;
    });

    const maxDim = 1600;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (!width || !height) return uriOrDataUrl;

    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return uriOrDataUrl;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL("image/webp", 0.84);
    const out = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.84);

    if (uriOrDataUrl.startsWith("data:") && out.length >= uriOrDataUrl.length) {
      return uriOrDataUrl;
    }
    return out;
  } catch {
    return uriOrDataUrl;
  }
}
