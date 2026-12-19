"use client";

import { ArrowUp, List, Loader2, MessageSquare, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { CountryLabel } from "~/components/CountryLabel";
import { EmojiPicker } from "~/components/EmojiPicker";
import { IconButton } from "~/components/ui/icon-button";
import { Input } from "~/components/ui/input";
import { useSession } from "~/lib/auth-client";
import { getDisplayName } from "~/lib/user";
import { startVisibilityAwarePolling } from "~/lib/polling";
import { subscribeToNotificationEvents } from "~/lib/realtime";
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

export function DirectMessagesPanel({
  open,
  onClose,
  openUserId,
}: {
  open: boolean;
  onClose: () => void;
  openUserId?: string | null;
}) {
  const { data: session } = useSession();
  const currentUserId = session?.user.id;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [partner, setPartner] = useState<Partner | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showList, setShowList] = useState(true);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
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
          const existing = new Set(prev.map((message) => message.id));
          return [
            ...data.messages.filter((message) => !existing.has(message.id)),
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
    if (!open || !openUserId) return;
    setSelectedUserId(openUserId);
    setShowList(false);
  }, [open, openUserId]);

  useEffect(() => {
    if (!open) return;
    setIsLoadingConversations(true);
    const stopPolling = startVisibilityAwarePolling(async () => {
      await fetchConversations();
      setIsLoadingConversations(false);
    }, 60000);
    const unsubscribe = subscribeToNotificationEvents(() => {
      void fetchConversations();
    });
    return () => {
      stopPolling();
      unsubscribe();
    };
  }, [open, fetchConversations]);

  useEffect(() => {
    if (!open || !selectedUserId) return;
    setMessages([]);
    setCursor(null);
    const stopPolling = startVisibilityAwarePolling(
      () => fetchMessages(selectedUserId),
      30000,
    );
    const unsubscribe = subscribeToNotificationEvents(() => {
      void fetchMessages(selectedUserId);
      void fetchConversations();
    });
    return () => {
      stopPolling();
      unsubscribe();
    };
  }, [open, selectedUserId, fetchMessages, fetchConversations]);

  useEffect(() => {
    if (!selectedUserId) {
      setPartner(null);
      return;
    }
    const conv = conversations.find((item) => item.userId === selectedUserId);
    if (conv) {
      setPartner({
        id: conv.userId,
        name: conv.name,
        username: conv.username,
        avatar: conv.avatar,
        location: conv.location,
        verified: conv.verified,
      });
      return;
    }
    void (async () => {
      const res = await fetch("/api/users/get", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as Partner;
      setPartner({
        id: data.id ?? selectedUserId,
        name: data.name,
        username: data.username,
        avatar: data.avatar,
        location: data.location,
        verified: data.verified,
      });
    })();
  }, [selectedUserId, conversations]);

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

  if (!open) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 hidden h-[460px] max-h-[calc(100vh-6rem)] w-[340px] max-w-[calc(100vw-2rem)] animate-fade-up flex-col overflow-hidden rounded-lg border border-primary/30 bg-background text-text shadow-2xl lg:flex">
      <div className="flex items-center justify-between gap-2 border-b border-primary/30 p-3">
        {showList ? (
          <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
            <MessageSquare className="h-5 w-5" />
            Mesaje
          </h2>
        ) : partner ? (
          <div className="flex min-w-0 items-center gap-2">
            <Avatar className="h-9 w-9">
              <AvatarImage src={partner.avatar ?? "/default-avatar.png"} />
              <AvatarFallback>
                {getDisplayName(partner.name, partner.username)[0] ?? "U"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="flex items-center gap-1 truncate text-sm font-semibold">
                {getDisplayName(partner.name, partner.username)}
                {partner.verified && <VerifiedBadge />}
                {partner.location && (
                  <CountryLabel
                    location={partner.location}
                    showName={false}
                  />
                )}
              </p>
              <p className="truncate text-xs text-text-muted">
                @{partner.username}
              </p>
            </div>
          </div>
        ) : (
          <h2 className="text-base font-semibold text-primary">Mesaje</h2>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {selectedUserId && (
            <IconButton
              label={
                showList ? "Înapoi la conversație" : "Lista conversațiilor"
              }
              variant="ghost"
              size="sm"
              tooltipSide="top"
              onClick={() => setShowList((prev) => !prev)}
            >
              {showList ? <MessageSquare /> : <List />}
            </IconButton>
          )}
          <IconButton
            label="Închide mesajele"
            variant="ghost"
            size="sm"
            tooltipSide="top"
            onClick={onClose}
          >
            <X />
          </IconButton>
        </div>
      </div>

      {showList ? (
        <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
          {isLoadingConversations && conversations.length === 0 ? (
            <div className="flex justify-center p-4">
              <span className="loader"></span>
            </div>
          ) : conversations.length === 0 ? (
            <p className="p-4 text-center text-sm text-text-muted">
              Nu ai conversații încă.
            </p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.userId}
                type="button"
                onClick={() => {
                  setSelectedUserId(conv.userId);
                  setShowList(false);
                }}
                className={`flex items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-primary/10 ${
                  selectedUserId === conv.userId ? "bg-primary/15" : ""
                }`}
              >
                <Avatar>
                  <AvatarImage src={conv.avatar ?? "/default-avatar.png"} />
                  <AvatarFallback>
                    {getDisplayName(conv.name, conv.username)[0] ?? "U"}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate text-sm font-semibold">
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
            ))
          )}
        </div>
      ) : selectedUserId ? (
        <>
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
            {cursor && (
              <IconButton
                label="Încarcă mesaje mai vechi"
                variant="ghost"
                size="sm"
                wrapperClassName="mx-auto"
                tooltipSide="top"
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
                  className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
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
            className="flex flex-col gap-2 border-t border-primary/30 p-2"
          >
            {error && <p className="text-xs text-error">{error}</p>}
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
                tooltipSide="top"
              >
                {isSending ? <Loader2 className="animate-spin" /> : <Send />}
              </IconButton>
            </div>
          </form>
        </>
      ) : null}
    </div>
  );
}
