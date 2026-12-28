export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/webp",
  "image/jpeg",
  "image/png",
] as const;

export const AVATAR_SIZE_PX = 256;
export const AVATAR_QUALITY = 0.85;
export const MAX_AVATAR_INPUT_BYTES = 10 * 1024 * 1024;
export const MAX_AVATAR_OUTPUT_BYTES = 524_288;

export interface ProcessedAvatar {
  blob: Blob;
  contentType: string;
}

export function validateAvatarFile(file: Pick<File, "type" | "size">): string | null {
  if (
    !file.type ||
    !(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase())
  ) {
    return "Format non supporté. Utilisez une image JPG, PNG ou WebP.";
  }
  if (file.size <= 0) {
    return "Le fichier sélectionné est vide.";
  }
  if (file.size > MAX_AVATAR_INPUT_BYTES) {
    return "Image trop volumineuse (10 Mo maximum).";
  }
  return null;
}

function loadHtmlImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Impossible de lire cette image."));
    };
    img.src = objectUrl;
  });
}

async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement when createImageBitmap is unsupported for a file
    }
  }
  return loadHtmlImage(file);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function processAvatarImage(file: File): Promise<ProcessedAvatar> {
  const validationError = validateAvatarFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const decoded = await decodeImage(file);
  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new Error("Dimensions d'image invalides.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_SIZE_PX;
    canvas.height = AVATAR_SIZE_PX;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Traitement d'image indisponible sur cet appareil.");
    }

    // Center-crop square (equivalent to object-fit: cover)
    const side = Math.min(decoded.width, decoded.height);
    const sx = (decoded.width - side) / 2;
    const sy = (decoded.height - side) / 2;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, sx, sy, side, side, 0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX);

    let blob = await canvasToBlob(canvas, "image/webp", AVATAR_QUALITY);
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", AVATAR_QUALITY);
    }

    if (blob && blob.size > MAX_AVATAR_OUTPUT_BYTES) {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.72);
    }

    if (!blob) {
      throw new Error("Impossible de compresser cette photo.");
    }
    if (blob.size > MAX_AVATAR_OUTPUT_BYTES) {
      throw new Error("La photo dépasse 512 Ko après compression.");
    }

    const contentType = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
    return { blob, contentType };
  } finally {
    decoded.cleanup();
  }
}
