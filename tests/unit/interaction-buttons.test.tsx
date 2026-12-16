// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import InteractionButtons from "~/components/InteractionButtons.client";

const pushMock = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
}));
vi.mock("~/lib/auth-client", () => ({
  useSession: () => ({
    data: { user: { id: "user-1", name: "Tester", email: "test@example.com" } },
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("InteractionButtons", () => {
  it("optimistically updates likes and blocks duplicate in-flight clicks", async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const { container } = render(
      <InteractionButtons
        postId="post-1"
        mediaQuery=""
        commentsNum={0}
        likes={[]}
      />,
    );

    const likeButton = container.querySelector<HTMLButtonElement>(
      'button[aria-pressed]',
    )!;
    fireEvent.click(likeButton);
    expect(likeButton).toHaveTextContent("1");
    expect(likeButton).toBeDisabled();

    fireEvent.click(likeButton);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch?.(new Response(JSON.stringify({ success: true }), { status: 200 }));
    await vi.waitFor(() => expect(likeButton).not.toBeDisabled());
  });
});
