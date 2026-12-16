// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageUploadButton } from "~/components/ImageUploadButton";

const uploadMock = vi.hoisted(() => vi.fn());
vi.mock("@vercel/blob/client", () => ({ upload: uploadMock }));

afterEach(() => {
  cleanup();
  uploadMock.mockReset();
});

describe("ImageUploadButton", () => {
  it("rejects invalid file types without uploading", async () => {
    const onUploadError = vi.fn();
    const onUploadComplete = vi.fn();
    const { container } = render(
      <ImageUploadButton
        onUploadComplete={onUploadComplete}
        onUploadError={onUploadError}
      />,
    );
    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )!;
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(onUploadError).toHaveBeenCalled());
    expect(onUploadError.mock.calls[0]?.[0]).toContain("doar imagini");
    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUploadComplete).not.toHaveBeenCalled();
  });

  it("uploads valid images and returns the public URL", async () => {
    uploadMock.mockResolvedValue({
      url: "https://example.public.blob.vercel-storage.com/photo.png",
    });
    const onUploadComplete = vi.fn();
    const { container } = render(
      <ImageUploadButton onUploadComplete={onUploadComplete} />,
    );
    const input = container.querySelector<HTMLInputElement>(
      'input[type="file"]',
    )!;
    const file = new File([new Uint8Array(10)], "photo.png", {
      type: "image/png",
    });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() =>
      expect(onUploadComplete).toHaveBeenCalledWith(
        "https://example.public.blob.vercel-storage.com/photo.png",
      ),
    );
    expect(uploadMock).toHaveBeenCalledWith(
      "photo.png",
      file,
      expect.objectContaining({
        access: "public",
        handleUploadUrl: "/api/upload",
        contentType: "image/png",
      }),
    );
    expect(screen.getByRole("button")).toBeInTheDocument();
  });
});
