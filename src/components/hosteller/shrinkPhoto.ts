import { MAX_UPLOAD_SIZE_BYTES } from "@/lib/constants";

const MAX_SIDE = 2000;

/**
 * Redraws a photo so it fits the upload limit and loses hidden data such as the
 * GPS position phones add. Returns null if the photo can't be read.
 */
export async function shrinkPhoto(file: File): Promise<File | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    // JPEG has no transparency, so fill first.
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    for (const quality of [0.85, 0.6]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_UPLOAD_SIZE_BYTES) {
        const name = `${file.name.replace(/\.[^.]+$/, "")}.jpg`;
        return new File([blob], name, { type: "image/jpeg" });
      }
    }
    return null;
  } catch {
    return null;
  }
}
