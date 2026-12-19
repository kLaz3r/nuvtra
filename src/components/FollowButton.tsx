"use client";

import { Loader2, UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IconButton } from "~/components/ui/icon-button";
import { useSession } from "~/lib/auth-client";

interface FollowButtonProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  followingId: string;
}

export default function FollowButton({
  className,
  followingId,
  ...props
}: FollowButtonProps) {
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const checkFollowStatus = async () => {
      if (!user?.id) return;
      try {
        const response = await fetch(
          `/api/follow/check?followerId=${String(user.id)}&followingId=${String(followingId)}`,
        );
        if (!response.ok) {
          throw new Error("Failed to check follow status");
        }
        const data = (await response.json()) as { isFollowing: boolean };
        setIsFollowing(data.isFollowing);
      } catch {
        setIsFollowing(false);
      }
    };

    void checkFollowStatus();
  }, [user?.id, followingId]);

  const handleToggleFollow = async () => {
    if (!user?.id) return;

    setIsLoading(true);
    try {
      const response = await fetch(
        "/api/follow/" + (isFollowing ? "delete" : "create"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            followerId: user.id,
            followingId: followingId,
          }),
        },
      );
        if (!response.ok) {
        throw new Error("Failed to toggle follow status");
      }

      setIsFollowing(!isFollowing);
      setIsLoading(false);
      router.refresh();
    } catch {
      setIsLoading(false);
    }
  };

  // Don't show the button while session is loading or trying to follow themselves
  if (isPending || user?.id === followingId) {
    return null;
  }

  if (!user) {
    return (
      <IconButton
        label="Autentifică-te pentru a urmări"
        variant="outline"
        size="md"
        onClick={() => router.push("/sign-in")}
        {...props}
      >
        <UserPlus />
      </IconButton>
    );
  }

  const label = isLoading ? "Loading..." : isFollowing ? "Nu urmari" : "Urmărește";

  return (
    <IconButton
      label={label}
      variant="primary"
      size="md"
      className={className}
      onClick={handleToggleFollow}
      disabled={isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="animate-spin" />
      ) : isFollowing ? (
        <UserMinus />
      ) : (
        <UserPlus />
      )}
    </IconButton>
  );
}
