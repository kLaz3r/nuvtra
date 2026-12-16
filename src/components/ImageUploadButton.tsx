"use client";

import { Camera, ImagePlus, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { IconButton } from "~/components/ui/icon-button";
import { validateImageFile } from "~/lib/upload";

type ImageUploadButtonProps = {
  onUploadComplete: (url: string) => void;
  onUploadBegin?: () => void;
  onUploadError?: (message: string) => void;
  readyText?: string;
  uploadingText?: string;
  className?: string;
};

export function ImageUploadButton({
  onUploadComplete,
  onUploadBegin,
  onUploadError,
  readyText = "Încarcă poza",
  uploadingText = "Se încarcă...",
  className,
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      onUploadError?.(validation.error);
      return;
    }

    setIsUploading(true);
    onUploadBegin?.();
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Încărcarea imaginii a eșuat.");
      }
      const data = (await response.json()) as { url: string };
      onUploadComplete(data.url);
    } catch (error) {
      console.error("Image upload failed:", error);
      onUploadError?.("Încărcarea imaginii a eșuat.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void handleFileChange(e)}
      />
      <IconButton
        label={isUploading ? uploadingText : readyText}
        variant="primary"
        size="md"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        className={className}
      >
        {isUploading ? (
          <Loader2 className="animate-spin" />
        ) : readyText.toLowerCase().includes("schimb") ? (
          <Camera />
        ) : (
          <ImagePlus />
        )}
      </IconButton>
    </>
  );
}
