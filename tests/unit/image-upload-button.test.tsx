// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageUploadButton } from "~/components/ImageUploadButton";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ImageUploadButton", () => {
  it("rejects invalid file types without uploading", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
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
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onUploadComplete).not.toHaveBeenCalled();
  });

  it("uploads valid images server-side and returns the public URL", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            url: "https://example.public.blob.vercel-storage.com/photo.png",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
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
    const fetchCall = fetchMock.mock.calls[0];
    expect(fetchCall?.[0]).toBe("/api/upload");
    const options = fetchCall?.[1];
    expect(options?.method).toBe("POST");
    expect(options?.body).toBeInstanceOf(FormData);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });
});
