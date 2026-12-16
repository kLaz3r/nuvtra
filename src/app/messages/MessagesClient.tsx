"use client";

import { ArrowLeft, ArrowUp, Loader2, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { CountryLabel } from "~/components/CountryLabel";
import { EmojiPicker } from "~/components/EmojiPicker";
import { IconButton } from "~/components/ui/icon-button";
import { Input } from "~/components/ui/input";
import { useSession } from "~/lib/auth-client";
import { getDisplayName } from "~/lib/user";
import { startVisibilityAwarePolling } from "~/lib/polling";
import { VerifiedBadge } from "~/components/VerifiedBadge";

type Conversation = {
  userId: string;
  name: string;
  username: string;
  avatar: string | null;
  location: string | null;
  verified: boolean;
  lastMessage: string;
  lastMessageAt: string;
  unread: number;
};

type Message = {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
};

type Partner = {
  id: string;
  name?: string | null;
  username: string;
  avatar: string | null;
  location?: string | null;
  verified?: boolean;
};

export function MessagesClient({
  initialUserId,
}: {
  initialUserId?: string;
}) {
  const { data: session } = useSession();
  const currentUserId = session?.user.id;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(
    initialUserId ?? null,
  );
  const [partner, setPartner] = useState<Partner | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messagesRequestRef = useRef(0);

  const fetchConversations = useCallback(async () => {
    const res = await fetch("/api/messages/conversations");
    if (!res.ok) return;
    const data = (await res.json()) as { conversations: Conversation[] };
    setConversations(data.conversations);
  }, []);

  const fetchMessages = useCallback(
    async (userId: string, olderCursor?: string) => {
      const requestId = olderCursor ? -1 : ++messagesRequestRef.current;
      const params = new URLSearchParams({ userId, limit: "30" });
      if (olderCursor) params.set("cursor", olderCursor);
      const res = await fetch(`/api/messages/get?${params.toString()}`);
      if (!res.ok) return;
      if (requestId !== -1 && requestId !== messagesRequestRef.current) return;
      const data = (await res.json()) as {
        messages: Message[];
        nextCursor: string | null;
      };
      if (olderCursor) {
        setMessages((prev) => {
          const existing = new Set(prev.map((m) => m.id));
          return [
            ...data.messages.filter((m) => !existing.has(m.id)),
            ...prev,
          ];
        });
      } else {
        setMessages(data.messages);
      }
      setCursor(data.nextCursor);
    },
    [],
  );

  useEffect(() => {
    return startVisibilityAwarePolling(fetchConversations, 15000);
  }, [fetchConversations]);

  useEffect(() => {
    if (!selectedUserId) return;
    let cancelled = false;
    const conv = conversations.find((c) => c.userId === selectedUserId);
    if (conv) {
      setPartner({
        id: conv.userId,
        name: conv.name,
        username: conv.username,
        avatar: conv.avatar,
        location: conv.location,
        verified: conv.verified,
      });
    } else {
      void (async () => {
        try {
          const res = await fetch("/api/users/get", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: selectedUserId }),
          });
          if (!res.ok || cancelled) return;
          const data = (await res.json()) as Partner;
          setPartner({
            id: data.id ?? selectedUserId,
            name: data.name,
            username: data.username,
            avatar: data.avatar,
            location: data.location,
            verified: data.verified,
          });
        } catch {
          // Partner info is supplementary; keep previous value.
        }
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [selectedUserId, conversations]);

  useEffect(() => {
    if (!selectedUserId) return;
    setMessages([]);
    setCursor(null);
    return startVisibilityAwarePolling(
      async () => {
        await fetchMessages(selectedUserId);
        await fetchConversations();
      },
      8000,
    );
  }, [selectedUserId, fetchMessages, fetchConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !content.trim() || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selectedUserId,
          content,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Message failed");
      }
      const data = (await res.json()) as { message: Message };
      setMessages((prev) => [...prev, data.message]);
      setContent("");
      void fetchConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message failed");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] w-full max-w-[1000px] flex-col gap-4 px-4 py-6 md:flex-row">
      <aside
        className={`w-full rounded-lg border border-primary/30 bg-background p-3 md:w-72 ${
          selectedUserId ? "hidden md:block" : ""
        }`}
      >
        <h2 className="mb-3 text-xl font-semibold text-primary">Mesaje</h2>
        {conversations.length === 0 ? (
          <p className="text-sm text-text-muted">Nu ai conversații încă.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {conversations.map((conv) => (
              <button
                key={conv.userId}
                type="button"
                onClick={() => setSelectedUserId(conv.userId)}
                className={`flex items-center gap-3 rounded-md p-2 text-left hover:bg-primary/10 ${
                  selectedUserId === conv.userId ? "bg-primary/15" : ""
                }`}
              >
                <Avatar>
                  <AvatarImage src={conv.avatar ?? "/default-avatar.png"} />
                  <AvatarFallback>
                  {getDisplayName(conv.name, conv.username)[0]}
                </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate font-semibold">
                      {getDisplayName(conv.name, conv.username)}
                    </span>
                    {conv.verified && <VerifiedBadge />}
                    {conv.location && (
                      <CountryLabel location={conv.location} showName={false} />
                    )}
                    {conv.unread > 0 && (
                      <span className="ml-auto rounded-full bg-primary px-1.5 text-xs font-bold text-background">
                        {conv.unread}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-text-muted">
                    {conv.lastMessage}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>

      <section
        className={`min-h-[60vh] flex-1 flex-col rounded-lg border border-primary/30 bg-background ${
          selectedUserId ? "flex" : "hidden md:flex"
        }`}
      >
        {!selectedUserId ? (
          <div className="flex flex-1 items-center justify-center p-8 text-text-muted">
            Selectează o conversație sau deschide profilul unui utilizator
            pentru a trimite un mesaj.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-primary/30 p-3">
              <IconButton
                label="Înapoi la conversații"
                variant="outline"
                size="sm"
                wrapperClassName="md:hidden"
                tooltipSide="bottom"
                onClick={() => setSelectedUserId(null)}
              >
                <ArrowLeft />
              </IconButton>
              {partner && (
                <>
                  <Avatar>
                    <AvatarImage
                      src={partner.avatar ?? "/default-avatar.png"}
                    />
                    <AvatarFallback>{partner.username[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col">
                    <div className="flex items-center gap-1 font-semibold">
                      {getDisplayName(partner.name, partner.username)}
                      {partner.verified && <VerifiedBadge />}
                      {partner.location && (
                        <CountryLabel
                          location={partner.location}
                          showName={false}
                        />
                      )}
                    </div>
                    <span className="text-xs text-text-muted">
                      @{partner.username}
                    </span>
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
              {cursor && (
                <IconButton
                  label="Încarcă mesaje mai vechi"
                  variant="ghost"
                  size="sm"
                  wrapperClassName="mx-auto"
                  onClick={() => void fetchMessages(selectedUserId, cursor)}
                >
                  <ArrowUp />
                </IconButton>
              )}
              {messages.length === 0 && (
                <p className="text-center text-sm text-text-muted">
                  Începe conversația.
                </p>
              )}
              {messages.map((message) => {
                const mine = message.senderId === currentUserId;
                return (
                  <div
                    key={message.id}
                    className={`max-w-[80%] animate-fade-up rounded-lg px-3 py-2 text-sm ${
                      mine
                        ? "self-end bg-primary text-background"
                        : "self-start border border-primary/30 bg-background"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <form
              onSubmit={(e) => void handleSend(e)}
              className="flex flex-col gap-2 border-t border-primary/30 p-3"
            >
              {error && <p className="text-sm text-error">{error}</p>}
              <div className="flex items-center gap-1.5">
                <Input
                  placeholder="Scrie un mesaj..."
                  value={content}
                  maxLength={2000}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-w-0 flex-1"
                />
                <EmojiPicker
                  onSelect={(emoji) => setContent((prev) => prev + emoji)}
                />
                <IconButton
                  type="submit"
                  label={isSending ? "Se trimite..." : "Trimite"}
                  variant="primary"
                  size="md"
                  disabled={isSending || !content.trim()}
                >
                  {isSending ? <Loader2 className="animate-spin" /> : <Send />}
                </IconButton>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
