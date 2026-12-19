"use client";

import { Heart, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Tooltip } from "~/components/ui/tooltip";
import { useSession } from "~/lib/auth-client";
import { cn } from "~/lib/utils";

async function like(postId: string) {
  const response = await fetch("/api/like/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ postId }),
  });
  if (!response.ok) throw new Error("Failed to create like");
}

async function unlike(postId: string) {
  const response = await fetch("/api/like/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ postId }),
  });
  if (!response.ok) throw new Error("Failed to delete like");
}

type InteractionButtonsProps = {
  postId: string;
  mediaQuery: string;
  commentsNum: number;
  likes?: {
    id: string;
    userId: string;
    postId: string;
  }[];
  likesCount?: number;
  likedByMe?: boolean;
};

export default function InteractionButtons({
  postId,
  mediaQuery,
  commentsNum,
  likes = [],
  likesCount,
  likedByMe,
}: InteractionButtonsProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user;
  const [liked, setLiked] = useState<boolean>(
    () => likedByMe ?? likes.some((item) => item.userId === user?.id),
  );
  const [likesNum, setLikesNum] = useState<number>(
    () => likesCount ?? likes.length,
  );
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    setLiked(likedByMe ?? likes.some((item) => item.userId === user?.id));
    setLikesNum(likesCount ?? likes.length);
  }, [likes, likesCount, likedByMe, user?.id]);

  const handleLikeToggle = async () => {
    if (!user) {
      router.push("/sign-in");
      return;
    }
    if (isPending) return;
    const previousLiked = liked;
    const previousCount = likesNum;
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesNum(Math.max(0, likesNum + (nextLiked ? 1 : -1)));
    setIsPending(true);
    try {
      if (nextLiked) {
        await like(postId);
      } else {
        await unlike(postId);
      }
    } catch (error) {
      console.error(error);
      setLiked(previousLiked);
      setLikesNum(previousCount);
    } finally {
      setIsPending(false);
    }
  };

  const buttonClassName = cn(
    "inline-flex h-7 items-center gap-1 rounded-md border border-primary/60 px-2 text-xs font-semibold text-primary transition-all duration-150 hover:bg-primary/10 active:scale-95 disabled:pointer-events-none disabled:opacity-50",
  );

  return (
    <div className={cn("flex items-center gap-2", mediaQuery)}>
      <Tooltip
        label={
          !user
            ? "Autentifică-te pentru a aprecia"
            : liked
              ? "Apreciat"
              : "Apreciază"
        }
      >
        <button
          type="button"
          onClick={() => void handleLikeToggle()}
          disabled={isPending}
          aria-pressed={liked}
          className={buttonClassName}
        >
          <Heart
            className={cn("h-4 w-4", liked && "animate-heart-pop fill-current")}
          />
          <span>{likesNum}</span>
        </button>
      </Tooltip>
      <Tooltip label="Comentează">
        <button
          type="button"
          onClick={() => router.push(`/post/${postId}`)}
          className={buttonClassName}
        >
          <MessageCircle className="h-4 w-4" />
          <span>{commentsNum}</span>
        </button>
      </Tooltip>
    </div>
  );
}
