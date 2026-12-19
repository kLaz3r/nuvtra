"use client";

import { ChevronDown, Loader2, Send, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { type Post as PostType, Post } from "~/components/Post";
import { CountryLabel } from "~/components/CountryLabel";
import { RichText } from "~/components/RichText";
import { IconButton } from "~/components/ui/icon-button";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { useSession } from "~/lib/auth-client";
import { getDisplayName } from "~/lib/user";

type CommentItem = {
  id: string;
  content: string;
  timestamp: string;
  author: {
    id: string;
    name?: string | null;
    username: string;
    avatar: string | null;
    location?: string | null;
    verified?: boolean;
  };
};

type PostResponse = Omit<PostType, "createdAt"> & {
  timestamp?: string;
  createdAt?: string | Date;
  comments: CommentItem[];
  commentsNextCursor?: string | null;
};

type CommentsResponse = {
  comments: CommentItem[];
  nextCursor: string | null;
};

export default function PostPage() {
  const { data: session } = useSession();
  const user = session?.user;
  const params = useParams();
  const postId = String(params["post-id"]);
  const [post, setPost] = useState<PostType | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsCursor, setCommentsCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function getPost() {
      try {
        const response = await fetch(`/api/posts/get/${postId}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });
        if (!response.ok) throw new Error("Failed to get post");
        const data = (await response.json()) as PostResponse;
        const createdAt = data.createdAt ?? data.timestamp ?? "";
        setPost({
          ...data,
          createdAt: new Date(createdAt),
          author: {
            ...data.author,
            createdAt: String(data.author.createdAt),
          },
          comments: data.comments.map((comment) => ({
            ...comment,
            timestamp: new Date(comment.timestamp),
            authorId: comment.author.id,
            postId: data.id,
            author: {
              id: comment.author.id,
              name: comment.author.name,
              username: comment.author.username,
              avatar: comment.author.avatar,
              location: comment.author.location ?? null,
            },
          })),
        });
        setComments(
          data.comments.map((comment) => ({
            ...comment,
            timestamp: String(comment.timestamp),
          })),
        );
        setCommentsCursor(data.commentsNextCursor ?? null);
      } catch (error) {
        console.error(error);
        setPost(null);
      } finally {
        setIsLoading(false);
      }
    }
    void getPost();
  }, [postId]);

  const loadMoreComments = async () => {
    if (!commentsCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        postId,
        cursor: commentsCursor,
        limit: "20",
      });
      const res = await fetch(`/api/comments/get?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load comments");
      const data = (await res.json()) as CommentsResponse;
      setComments((prev) => {
        const existing = new Set(prev.map((c) => c.id));
        return [
          ...prev,
          ...data.comments.filter((c) => !existing.has(c.id)),
        ];
      });
      setCommentsCursor(data.nextCursor);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingMore(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-2 py-6 text-text">
        <span className="loader"></span>
      </div>
    );
  }
  if (!post) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-start gap-4 bg-background px-2 py-6 text-text">
      <div className="flex w-full max-w-[650px] flex-col items-center justify-between gap-4">
        <Post post={post} trackView />
        {user ? (
          <CreateComment postId={postId} />
        ) : (
          <div className="flex w-full flex-col items-center gap-2 rounded-lg border border-primary/30 bg-background p-4 text-center text-sm text-text-muted sm:p-6">
            <p>Autentifică-te pentru a adăuga un comentariu.</p>
            <Link
              href="/sign-in"
              className="rounded-md border border-primary px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
            >
              Autentifică-te
            </Link>
          </div>
        )}
        <Comments comments={comments} currentUserId={user?.id ?? null} />
        {commentsCursor && (
          <IconButton
            label={loadingMore ? "Se încarcă..." : "Încarcă mai multe comentarii"}
            variant="outline"
            size="md"
            onClick={() => void loadMoreComments()}
            disabled={loadingMore}
          >
            {loadingMore ? <Loader2 className="animate-spin" /> : <ChevronDown />}
          </IconButton>
        )}
      </div>
    </div>
  );
}

const Comments = ({
  comments,
  currentUserId,
}: {
  comments: CommentItem[];
  currentUserId: string | null;
}) => {
  if (comments.length === 0) return null;

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffInSeconds < 60) return "Chiar acum";
    if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `acum ${minutes} ${minutes === 1 ? "minut" : "minute"}`;
    }
    if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `acum ${hours} ${hours === 1 ? "oră" : "ore"}`;
    }
    if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400);
      return `acum ${days} ${days === 1 ? "zi" : "zile"}`;
    }
    return date.toLocaleDateString("ro-RO", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const handleDelete = async (commentId: string) => {
    if (!window.confirm("Ștergi acest comentariu?")) return;
    const res = await fetch("/api/comments/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId }),
    });
    if (res.ok) window.location.reload();
  };

  return (
    <div className="flex w-full max-w-[500px] flex-col items-start justify-start gap-4 rounded-lg bg-background p-6 shadow-post md:max-w-[650px]">
      {comments.map((comment) => (
        <div
          key={comment.id}
          className="flex w-full flex-col items-start justify-between gap-2"
        >
          <div className="flex w-full items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Image
                  src={comment.author.avatar ?? "/default-avatar.png"}
                  width={20}
                  height={20}
                  alt="comment author avatar"
                  className="h-8 w-8 rounded-full"
                />
                <div className="flex flex-col">
                  <p className="flex items-center gap-1 text-sm font-semibold">
                    {getDisplayName(
                      comment.author.name,
                      comment.author.username,
                    )}
                    {comment.author.verified && <VerifiedBadge />}
                  </p>
                  <span className="text-xs text-text-muted">
                    @{comment.author.username}
                    {comment.author.location && (
                      <CountryLabel
                        location={comment.author.location}
                        showName={false}
                        className="ml-1"
                      />
                    )}
                  </span>
                </div>
              </div>
              <p className="text-text-muted text-sm">
                {formatTimestamp(comment.timestamp)}
              </p>
            </div>
            {currentUserId && comment.author.id === currentUserId && (
              <IconButton
                label="Șterge"
                variant="destructive"
                size="sm"
                onClick={() => void handleDelete(comment.id)}
              >
                <Trash2 />
              </IconButton>
            )}
          </div>
          <RichText
            content={comment.content}
            className="text-text-muted text-sm"
          />
        </div>
      ))}
    </div>
  );
};

const CreateComment = ({ postId }: { postId: string }) => {
  const [comment, setComment] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      setError("Comentariul nu poate fi gol.");
      return;
    }
    try {
      setIsLoading(true);
      setError("");
      const response = await fetch("/api/comments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId,
          content: comment,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Failed to create comment");
      }
      window.location.reload();
    } catch (error) {
      console.error(error);
      setError(
        error instanceof Error ? error.message : "Error creating comment",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex w-full flex-col items-end justify-start gap-2"
    >
      <textarea
        placeholder="Adaugă un comentariu..."
        value={comment}
        maxLength={1000}
        onChange={(e) => setComment(e.target.value)}
        className="h-32 w-full rounded-lg border border-primary bg-background p-4 text-text outline-none"
      ></textarea>
      {error && <p className="text-error">{error}</p>}
      {isLoading ? (
        <span className="loader"></span>
      ) : (
        <IconButton
          type="submit"
          label="Postează"
          variant="accent"
          size="md"
        >
          <Send />
        </IconButton>
      )}
    </form>
  );
};
