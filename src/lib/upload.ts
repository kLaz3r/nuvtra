export const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type ImageValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export function validateImageFile(file: {
  type: string;
  size: number;
}): ImageValidationResult {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return {
      valid: false,
      error: "Poți încărca doar imagini JPG, PNG, WebP sau GIF.",
    };
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return { valid: false, error: "Imaginea trebuie să fie sub 4MB." };
  }
  if (file.size <= 0) {
    return { valid: false, error: "Fișierul este gol." };
  }
  return { valid: true };
}
