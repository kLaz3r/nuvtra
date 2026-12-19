"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { CheckCheck, LogIn, Menu, UserPlus, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { CountryLabel } from "~/components/CountryLabel";
import { DirectMessagesPanel } from "~/components/DirectMessagesPanel";
import { IconButton } from "~/components/ui/icon-button";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Tooltip } from "~/components/ui/tooltip";
import { signOut, useSession } from "~/lib/auth-client";
import { startVisibilityAwarePolling } from "~/lib/polling";
import { subscribeToNotificationEvents } from "~/lib/realtime";
import { playMessageSound, unlockNotificationSound } from "~/lib/sound";
import { getDisplayName } from "~/lib/user";
import { cn } from "~/lib/utils";
import { ThemeToggle } from "./theme-toggle";

type Notification = {
  id: string;
  type: "LIKE" | "COMMENT" | "FOLLOW" | "MENTION" | "MESSAGE";
  message: string;
  isRead: boolean;
  timestamp: Date;
  postId: string | null;
  creator: {
    id: string;
    username: string;
    avatar: string | null;
  };
};

function NotificationItem({
  notification,
  onClose,
  onOpenMessage,
}: {
  notification: Notification;
  onClose: () => void;
  onOpenMessage?: (userId: string) => void;
}) {
  const router = useRouter();

  const getNotificationIcon = (type: Notification["type"]) => {
    switch (type) {
      case "LIKE":
        return <HeartIcon />;
      case "COMMENT":
        return <CommentIcon />;
      case "FOLLOW":
        return <UserIcon />;
      case "MENTION":
        return <span className="font-bold">@</span>;
      case "MESSAGE":
        return <MessageIconSVG />;
      default:
        return null;
    }
  };

  const handleClick = async () => {
    try {
      const response = await fetch("/api/notifications/mark-read", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ notificationId: notification.id }),
      });

      if (!response.ok) {
        throw new Error("Failed to mark notification as read");
      }

      switch (notification.type) {
        case "LIKE":
        case "COMMENT":
          if (notification.postId) {
            router.push(`/post/${notification.postId}`);
          }
          break;
        case "FOLLOW":
          router.push(`/user/${notification.creator.id}`);
          break;
        case "MENTION":
          if (notification.postId) {
            router.push(`/post/${notification.postId}`);
          } else {
            router.push(`/user/${notification.creator.id}`);
          }
          break;
        case "MESSAGE":
          if (onOpenMessage) {
            onOpenMessage(notification.creator.id);
          } else {
            router.push(`/messages?userId=${notification.creator.id}`);
            onClose();
          }
          break;
      }
    } catch (error) {
      // Log error but continue with closing
      console.error("Failed to handle notification:", error);
      onClose();
    }
  };

  return (
    <button
      onClick={() => void handleClick()}
      className={cn(
        "hover:bg-muted flex w-full items-start gap-3 rounded-lg p-3 transition-colors",
        !notification.isRead && "bg-muted/50",
      )}
    >
      <div className="mt-1 text-primary">
        {getNotificationIcon(notification.type)}
      </div>
      <div className="flex flex-col gap-1 text-left">
        <p className="text-sm">{notification.message}</p>
        <span className="text-muted-foreground text-xs">
          {new Date(notification.timestamp).toLocaleDateString("ro-RO", {
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "numeric",
          })}
        </span>
      </div>
    </button>
  );
}

const HeartIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);

const CommentIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const UserIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const LogoutIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="25"
      viewBox="0 0 24 25"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
};

function NotificationsPanel({
  notifications,
  isLoading,
  onMarkAllRead,
  onClose,
  onOpenMessage,
  scrollClassName = "h-[min(60vh,400px)]",
}: {
  notifications: Notification[];
  isLoading: boolean;
  onMarkAllRead: () => void;
  onClose: () => void;
  onOpenMessage?: (userId: string) => void;
  scrollClassName?: string;
}) {
  const hasUnread = notifications.some((n) => !n.isRead);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-primary">Notificări</h2>
        {hasUnread && (
          <IconButton
            label="Marchează toate citite"
            variant="ghost"
            size="sm"
            onClick={onMarkAllRead}
          >
            <CheckCheck />
          </IconButton>
        )}
      </div>
      <ScrollArea className={scrollClassName}>
        {isLoading ? (
          <p className="text-muted-foreground text-center text-sm">
            Se încarcă notificările...
          </p>
        ) : notifications.length === 0 ? (
          <p className="text-muted-foreground text-center text-sm">
            Nu ai notificări
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onClose={onClose}
                onOpenMessage={onOpenMessage}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

export function NavbarWrapper() {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [messageTargetUserId, setMessageTargetUserId] = useState<string | null>(
    null,
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const notificationsInitializedRef = useRef(false);
  const messageSignaturesRef = useRef<Set<string>>(new Set());
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user;
  const isAdmin =
    (session?.user as { role?: string } | undefined)?.role === "admin";
  const router = useRouter();

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    const unlock = () => unlockNotificationSound();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const updateNotifications = useCallback(
    (data: Notification[], allowSound = true) => {
      const signatures = data
        .filter((notification) => !notification.isRead && notification.type === "MESSAGE")
        .map(
          (notification) =>
            `${notification.id}:${notification.message}:${new Date(notification.timestamp).getTime()}`,
        );
      if (allowSound && notificationsInitializedRef.current) {
        const hasNewMessage = signatures.some(
          (signature) => !messageSignaturesRef.current.has(signature),
        );
        if (hasNewMessage) {
          playMessageSound();
        }
      }
      messageSignaturesRef.current = new Set(signatures);
      notificationsInitializedRef.current = true;
      setNotifications(data);
    },
    [],
  );

  const userId = user?.id;
  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await fetch("/api/notifications/get", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!response.ok) throw new Error("Failed to fetch notifications");
      const data = (await response.json()) as Notification[];
      updateNotifications(data);
    } catch {
      // Keep the last known notifications on transient errors.
    } finally {
      setIsLoading(false);
    }
  }, [userId, updateNotifications]);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications, isNotificationsOpen, isMenuOpen]);

  useEffect(() => {
    if (!userId) return;
    const unsubscribe = subscribeToNotificationEvents(() => {
      void fetchNotifications();
    });
    // Low-frequency polling fallback in case SSE is unavailable or reconnecting.
    const stopPolling = startVisibilityAwarePolling(fetchNotifications, 60000);
    return () => {
      unsubscribe();
      stopPolling();
    };
  }, [userId, fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await fetch("/api/notifications/mark-all-read", { method: "POST" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (error) {
      console.error(error);
    }
  };

  const handleLogout = async () => {
    setIsMenuOpen(false);
    await signOut();
    router.push("/sign-in");
    router.refresh();
  };

  if (
    pathname === "/" ||
    pathname === "/sign-in" ||
    pathname === "/sign-up"
  )
    return null;

  const hasUnread = notifications.some((n) => !n.isRead);
  const hasUnreadMessages = notifications.some(
    (n) => !n.isRead && n.type === "MESSAGE",
  );
  const avatarUrl = user?.avatar ?? user?.image ?? "/default-avatar.png";
  const initial =
    getDisplayName(user?.name, user?.username)[0]?.toUpperCase() ?? "U";

  return (
    <>
      <nav
        data-app-nav
        className="fixed inset-y-0 right-0 z-40 hidden w-20 flex-col items-center justify-between border-l border-primary/30 bg-background/95 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:flex"
      >
        <div className="flex flex-col items-center gap-6">
          <Tooltip label="Acasă" side="left">
            <Link
              href="/feed"
              aria-label="NUVTRA"
              className="shrink-0 transition-transform duration-200 hover:scale-[1.05]"
            >
              <div className="w-12">
                <NuvtraSVG />
              </div>
            </Link>
          </Tooltip>
          <div className="flex flex-col items-center gap-2">
            <NavIconLink href="/feed" label="Acasă">
              <HomeIconSVG />
            </NavIconLink>
            <NavIconLink href="/search" label="Căutare">
              <SearchIconSVG />
            </NavIconLink>
            {isAdmin && (
              <NavIconLink href="/admin" label="Admin Dashboard">
                <AdminIconSVG />
              </NavIconLink>
            )}
            {user && (
              <>
                <NavIconLink href="/creator" label="Creator Studio">
                  <CreatorIconSVG />
                </NavIconLink>
                <Tooltip label="Mesaje" side="left">
                  <button
                    type="button"
                    aria-label="Mesaje"
                    aria-expanded={isMessagesOpen}
                    onClick={() => setIsMessagesOpen((prev) => !prev)}
                    className={cn(
                      "relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150 hover:bg-primary/10 active:scale-95 [&_svg]:h-5 [&_svg]:w-5",
                      isMessagesOpen && "bg-primary/15",
                    )}
                  >
                    <MessageIconSVG />
                    {hasUnreadMessages && (
                      <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
                    )}
                  </button>
                </Tooltip>
                <NavIconLink href="/saved" label="Postări salvate">
                  <BookmarkIconSVG />
                </NavIconLink>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <ThemeToggle tooltipSide="left" />
          {user ? (
            <>
          <PopoverPrimitive.Root
            open={isNotificationsOpen}
            onOpenChange={setIsNotificationsOpen}
          >
            <Tooltip label="Notificări" side="left">
              <PopoverPrimitive.Trigger asChild>
                <button
                  type="button"
                  className="relative rounded-xl p-2.5 hover:bg-primary/10"
                  aria-label="Notificări"
                >
                  <BellIconSVG />
                  {hasUnread && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
                  )}
                </button>
              </PopoverPrimitive.Trigger>
            </Tooltip>
            <PopoverPrimitive.Portal>
              <PopoverPrimitive.Content
                side="left"
                align="end"
                sideOffset={8}
                className={cn(
                  "z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-primary/30 bg-background p-4 shadow-md outline-none",
                  "data-[state=open]:animate-in data-[state=closed]:animate-out",
                  "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
                  "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
                  "data-[side=bottom]:slide-in-from-top-2",
                  "data-[side=top]:slide-in-from-bottom-2",
                  "data-[side=left]:slide-in-from-right-2",
                  "data-[side=right]:slide-in-from-left-2",
                )}
              >
                <NotificationsPanel
                  notifications={notifications}
                  isLoading={isLoading}
                  onMarkAllRead={() => void handleMarkAllRead()}
                  onClose={() => setIsNotificationsOpen(false)}
                  onOpenMessage={(userId) => {
                    setIsNotificationsOpen(false);
                    setMessageTargetUserId(userId);
                    setIsMessagesOpen(true);
                  }}
                />
                <PopoverPrimitive.Arrow className="fill-background" />
              </PopoverPrimitive.Content>
            </PopoverPrimitive.Portal>
          </PopoverPrimitive.Root>
          <Tooltip label="Deconectare" side="left">
            <button
              type="button"
              aria-label="Deconectare"
              onClick={() => void handleLogout()}
              className="rounded-xl p-2 hover:bg-primary/10"
            >
              <LogoutIconSVG />
            </button>
          </Tooltip>
          <Tooltip label="Profilul meu" side="left">
            <Link
              href={`/user/${user.id}`}
              aria-label="Profilul meu"
              className="relative block h-10 w-10"
            >
              <Avatar>
                <AvatarImage src={avatarUrl} alt="Profile" />
                <AvatarFallback>{initial}</AvatarFallback>
              </Avatar>
            </Link>
          </Tooltip>
            </>
          ) : (
            <>
              <Tooltip label="Autentificare" side="left">
                <Link
                  href="/sign-in"
                  aria-label="Autentificare"
                  className="rounded-xl p-2.5 text-primary hover:bg-primary/10"
                >
                  <LogIn className="h-5 w-5" />
                </Link>
              </Tooltip>
              <Tooltip label="Creează cont" side="left">
                <Link
                  href="/sign-up"
                  aria-label="Creează cont"
                  className="rounded-xl p-2.5 text-primary hover:bg-primary/10"
                >
                  <UserPlus className="h-5 w-5" />
                </Link>
              </Tooltip>
            </>
          )}
        </div>
      </nav>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-primary/30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
          <MobileBottomLink href="/feed" label="Acasă">
            <HomeIconSVG />
          </MobileBottomLink>
          <MobileBottomLink href="/search" label="Căutare">
            <SearchIconSVG />
          </MobileBottomLink>
          {user && (
            <>
              <MobileBottomLink href="/creator" label="Creator Studio">
                <CreatorIconSVG />
              </MobileBottomLink>
              <MobileBottomLink
                href="/messages"
                label="Mesaje"
                showDot={hasUnreadMessages}
              >
                <MessageIconSVG />
              </MobileBottomLink>
              <MobileBottomLink href="/saved" label="Postări salvate">
                <BookmarkIconSVG />
              </MobileBottomLink>
            </>
          )}
          <button
            type="button"
            aria-label="Deschide meniul"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(true)}
            className="relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150 hover:bg-primary/10 active:scale-90"
          >
            <Menu className="h-6 w-6 text-accent" />
            {user && hasUnread && (
              <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
            )}
          </button>
          {user ? (
            <Link
              href={`/user/${user.id}`}
              aria-label="Profilul meu"
              className="relative flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-primary/40 transition-transform active:scale-95"
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={avatarUrl} alt="Profile" />
                <AvatarFallback>{initial}</AvatarFallback>
              </Avatar>
            </Link>
          ) : (
            <MobileBottomLink href="/sign-in" label="Autentificare">
              <LogIn className="h-6 w-6 text-primary" />
            </MobileBottomLink>
          )}
        </div>
      </nav>

      {user && (
        <DirectMessagesPanel
          open={isMessagesOpen}
          openUserId={messageTargetUserId}
          onClose={() => {
            setIsMessagesOpen(false);
            setMessageTargetUserId(null);
          }}
        />
      )}

      {isMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Închide meniul"
            className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-sm"
            onClick={() => setIsMenuOpen(false)}
          />
          <aside className="absolute right-0 top-0 flex h-full w-80 max-w-[88vw] animate-slide-in-right flex-col gap-4 overflow-y-auto border-l border-primary/30 bg-background p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {user ? (
                  <Avatar className="h-11 w-11">
                    <AvatarImage src={avatarUrl} alt="Profile" />
                    <AvatarFallback>{initial}</AvatarFallback>
                  </Avatar>
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 text-primary">
                    <UserRound className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate font-semibold">
                    {user
                      ? getDisplayName(user.name, user.username) || "Utilizator"
                      : "Vizitator"}
                    {user?.location && (
                      <CountryLabel location={user.location} showName={false} />
                    )}
                  </p>
                  <p className="truncate text-xs text-text-muted">
                    {user ? `@${user.username ?? ""}` : "Doar vizualizare"}
                  </p>
                </div>
              </div>
              <Tooltip label="Închide meniul" side="left">
                <button
                  type="button"
                  aria-label="Închide meniul"
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-md border border-primary/30 p-2 text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </Tooltip>
            </div>

            <div className="flex flex-col gap-1">
              <MobileNavLink href="/feed" label="Acasă" icon={<HomeIconSVG />} onClick={() => setIsMenuOpen(false)} />
              <MobileNavLink href="/search" label="Căutare" icon={<SearchIconSVG />} onClick={() => setIsMenuOpen(false)} />
              {user ? (
                <>
                  <MobileNavLink href="/messages" label="Mesaje" icon={<MessageIconSVG />} onClick={() => setIsMenuOpen(false)} />
                  <MobileNavLink href="/saved" label="Postări salvate" icon={<BookmarkIconSVG />} onClick={() => setIsMenuOpen(false)} />
                  <MobileNavLink href="/creator" label="Creator Studio" icon={<CreatorIconSVG />} onClick={() => setIsMenuOpen(false)} />
                  {isAdmin && (
                    <MobileNavLink href="/admin" label="Admin Dashboard" icon={<AdminIconSVG />} onClick={() => setIsMenuOpen(false)} />
                  )}
                  <MobileNavLink href="/settings" label="Setări profil" icon={<UserIcon />} onClick={() => setIsMenuOpen(false)} />
                </>
              ) : (
                <>
                  <MobileNavLink href="/sign-in" label="Autentificare" icon={<LogIn className="h-5 w-5" />} onClick={() => setIsMenuOpen(false)} />
                  <MobileNavLink href="/sign-up" label="Creează cont" icon={<UserPlus className="h-5 w-5" />} onClick={() => setIsMenuOpen(false)} />
                </>
              )}
            </div>

            {user && (
              <div className="border-t border-primary/20 pt-4">
                <NotificationsPanel
                  notifications={notifications}
                  isLoading={isLoading}
                  onMarkAllRead={() => void handleMarkAllRead()}
                  onClose={() => setIsMenuOpen(false)}
                  scrollClassName="max-h-56"
                />
              </div>
            )}

            <div className="mt-auto flex flex-col gap-2 border-t border-primary/20 pt-4">
              <div className="flex items-center justify-between rounded-md px-2 py-1.5">
                <span className="text-sm font-medium">Temă</span>
                <ThemeToggle tooltipSide="left" />
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-semibold text-red-400 hover:bg-red-500/10"
                >
                  <LogoutIconSVG />
                  <span>Deconectare</span>
                </button>
              ) : (
                <p className="px-2 text-xs text-text-muted">
                  Mod vizitator: poți doar vizualiza conținutul public.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function NavIconLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip label={label} side="left">
      <Link
        href={href}
        aria-label={label}
        className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-primary/10 active:scale-95 [&_svg]:h-5 [&_svg]:w-5"
      >
        {children}
      </Link>
    </Tooltip>
  );
}

function MobileBottomLink({
  href,
  label,
  showDot = false,
  children,
}: {
  href: string;
  label: string;
  showDot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150 hover:bg-primary/10 active:scale-90 [&_svg]:h-6 [&_svg]:w-6"
    >
      {children}
      {showDot && (
        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
      )}
    </Link>
  );
}

function MobileNavLink({
  href,
  label,
  icon,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 rounded-md px-2 py-2.5 text-sm font-medium transition-all duration-200 hover:translate-x-0.5 hover:bg-primary/10 active:scale-[0.99]"
    >
      <span className="flex h-6 w-6 items-center justify-center [&_svg]:h-5 [&_svg]:w-5">
        {icon}
      </span>
      <span>{label}</span>
    </Link>
  );
}

const HomeIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="33"
      height="25"
      viewBox="0 0 33 25"
      fill="currentColor"
      className="text-accent"
    >
      <path d="M16.0112 6.48566L5.48289 14.9604V24.107C5.48289 24.3439 5.57915 24.571 5.7505 24.7385C5.92184 24.9059 6.15424 25 6.39656 25L12.7957 24.9838C13.0372 24.9826 13.2684 24.888 13.4388 24.7207C13.6092 24.5534 13.7048 24.3269 13.7048 24.0909V18.7493C13.7048 18.5125 13.8011 18.2853 13.9724 18.1179C14.1438 17.9504 14.3761 17.8563 14.6185 17.8563H18.2732C18.5155 17.8563 18.7479 17.9504 18.9192 18.1179C19.0906 18.2853 19.1868 18.5125 19.1868 18.7493V24.087C19.1865 24.2045 19.2098 24.3209 19.2556 24.4295C19.3013 24.5382 19.3686 24.637 19.4534 24.7202C19.5383 24.8034 19.6392 24.8694 19.7502 24.9145C19.8612 24.9595 19.9803 24.9827 20.1005 24.9827L26.4974 25C26.7397 25 26.9721 24.9059 27.1434 24.7385C27.3148 24.571 27.411 24.3439 27.411 24.107V14.9542L16.885 6.48566C16.7612 6.38817 16.607 6.33501 16.4481 6.33501C16.2892 6.33501 16.135 6.38817 16.0112 6.48566ZM32.6418 12.2458L27.8679 8.39993V0.669718C27.8679 0.492097 27.7957 0.321752 27.6672 0.196156C27.5386 0.0705595 27.3643 0 27.1826 0H23.9848C23.803 0 23.6287 0.0705595 23.5002 0.196156C23.3717 0.321752 23.2995 0.492097 23.2995 0.669718V4.72207L18.1869 0.611117C17.6963 0.21653 17.0806 0.000788785 16.4452 0.000788785C15.8098 0.000788785 15.1942 0.21653 14.7036 0.611117L0.248689 12.2458C0.1793 12.3018 0.121892 12.3707 0.0797441 12.4484C0.0375964 12.5262 0.0115355 12.6113 0.00305061 12.6989C-0.00543432 12.7865 0.00382295 12.8748 0.0302935 12.9589C0.0567641 13.043 0.0999291 13.1212 0.157322 13.189L1.61349 14.9191C1.67072 14.9871 1.74113 15.0434 1.82066 15.0848C1.9002 15.1262 1.98731 15.1519 2.077 15.1603C2.16669 15.1688 2.25721 15.1598 2.34337 15.1341C2.42954 15.1083 2.50965 15.0661 2.57913 15.01L16.0112 4.19746C16.135 4.09997 16.2892 4.04681 16.4481 4.04681C16.607 4.04681 16.7612 4.09997 16.885 4.19746L30.3176 15.01C30.387 15.0661 30.467 15.1083 30.553 15.1342C30.6391 15.1601 30.7295 15.1691 30.8191 15.1608C30.9087 15.1525 30.9958 15.1271 31.0754 15.0859C31.1549 15.0447 31.2254 14.9886 31.2827 14.9208L32.7389 13.1906C32.7962 13.1225 32.8392 13.0439 32.8654 12.9594C32.8915 12.875 32.9003 12.7863 32.8913 12.6985C32.8823 12.6107 32.8556 12.5255 32.8128 12.4478C32.77 12.3701 32.7119 12.3015 32.6418 12.2458Z" />
    </svg>
  );
};

const SearchIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="25"
      height="25"
      viewBox="0 0 25 25"
      fill="currentColor"
      className="text-accent"
    >
      <path d="M24.6582 21.6162L19.79 16.748C19.5703 16.5283 19.2725 16.4062 18.96 16.4062H18.1641C19.5117 14.6826 20.3125 12.5146 20.3125 10.1562C20.3125 4.5459 15.7666 0 10.1562 0C4.5459 0 0 4.5459 0 10.1562C0 15.7666 4.5459 20.3125 10.1562 20.3125C12.5146 20.3125 14.6826 19.5117 16.4062 18.1641V18.96C16.4062 19.2725 16.5283 19.5703 16.748 19.79L21.6162 24.6582C22.0752 25.1172 22.8174 25.1172 23.2715 24.6582L24.6533 23.2764C25.1123 22.8174 25.1123 22.0752 24.6582 21.6162ZM10.1562 16.4062C6.7041 16.4062 3.90625 13.6133 3.90625 10.1562C3.90625 6.7041 6.69922 3.90625 10.1562 3.90625C13.6084 3.90625 16.4062 6.69922 16.4062 10.1562C16.4062 13.6084 13.6133 16.4062 10.1562 16.4062Z" />
    </svg>
  );
};

const BookmarkIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="22"
      height="25"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </svg>
  );
};

const AdminIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
};

const CreatorIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="M3 3v18h18" />
      <path d="m7 16 4-8 4 5 4-9" />
    </svg>
  );
};

const MessageIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-accent"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
};

const BellIconSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="22"
      height="25"
      viewBox="0 0 22 25"
      fill="currentColor"
      className="text-accent"
    >
      <path d="M11 25C12.7345 25 14.1414 23.6011 14.1414 21.875H7.85863C7.85863 23.6011 9.26554 25 11 25ZM21.5772 17.6899C20.6284 16.6763 18.8532 15.1514 18.8532 10.1562C18.8532 6.3623 16.1778 3.3252 12.5704 2.58008V1.5625C12.5704 0.699707 11.8672 0 11 0C10.1328 0 9.42956 0.699707 9.42956 1.5625V2.58008C5.82216 3.3252 3.14681 6.3623 3.14681 10.1562C3.14681 15.1514 1.37159 16.6763 0.422845 17.6899C0.128203 18.0049 -0.0024214 18.3813 3.3952e-05 18.75C0.00543572 19.5508 0.637443 20.3125 1.57637 20.3125H20.4236C21.3626 20.3125 21.9951 19.5508 22 18.75C22.0024 18.3813 21.8718 18.0044 21.5772 17.6899Z" />
    </svg>
  );
};

const NuvtraSVG = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="41"
      height="40"
      viewBox="0 0 41 40"
      fill="currentColor"
      className="text-primary"
    >
      <path d="M25.945 17.348C25.6747 17.043 23.7246 15.0515 21.6115 12.9224C16.5711 7.84392 12.4841 3.58998 11.8052 2.71545C11.5472 2.38306 12.0094 2.07644 13.825 1.37555C17.6656 -0.107021 21.3612 -0.384519 25.3398 0.510924L26.5971 0.793896L26.6091 4.02965C26.6535 15.9409 26.6442 17.9049 26.5436 17.9037C26.4847 17.9029 26.2154 17.6529 25.945 17.348Z" />
      <path d="M31.7435 23.5108L28.8722 20.6473L28.8241 11.1243C28.7976 5.88665 28.8131 1.60132 28.8585 1.60132C29.0382 1.60132 31.1615 3.03651 32.5578 4.10174C33.3695 4.72094 34.178 5.29615 34.3545 5.37999L34.6755 5.53243V15.9534C34.6755 21.6849 34.6619 26.3744 34.6451 26.3744C34.6284 26.3744 33.3227 25.0858 31.7435 23.5108Z" />
      <path d="M4.37764 30.9431C0.686394 25.5516 -0.151207 18.7103 2.1808 13C2.57493 12.0349 4.51525 8.69471 4.68181 8.69458C4.84065 8.69445 4.93063 27.4542 4.78472 30.1491L4.71504 31.4359L4.37764 30.9431Z" />
      <path d="M36.8924 20.0487C36.8632 8.97772 36.8694 8.54571 37.0529 8.79664C37.1579 8.94016 37.4426 9.32129 37.6856 9.64358C41.5 14.7032 41.9404 22.6132 38.7684 29.0906C38.3957 29.8515 37.1367 31.5625 36.9498 31.5618C36.9349 31.5618 36.9091 26.3809 36.8924 20.0487Z" />
      <path d="M30.6846 34.6587C29.1008 33.0947 27.0916 31.0433 25.3652 29.2277C24.9527 28.7939 23.3143 27.105 21.7244 25.4746C18.799 22.4749 17.5905 21.201 13.4355 16.7365C12.1702 15.377 10.196 13.328 9.04844 12.1832L6.96191 10.1018L6.99265 7.82371L7.02338 5.54562L7.79516 4.8891C8.21964 4.52801 8.7114 4.04772 8.88795 3.8218C9.28088 3.31899 9.31214 3.31594 9.67015 3.7453C9.82794 3.93454 10.2647 4.37521 10.6408 4.72457C11.0168 5.07394 11.6382 5.71709 12.0217 6.15379C12.8401 7.08589 18.2653 12.7218 21.1935 15.6819C23.293 17.8043 24.9929 19.6087 26.3796 21.187C26.8145 21.6819 28.4072 23.3494 29.919 24.8924C31.4308 26.4354 32.9269 27.9865 33.2436 28.3392C33.5602 28.6919 34.024 29.1619 34.2741 29.3837L34.7289 29.7869V32.1867V34.5866L34.3811 34.7882C33.8709 35.0841 32.7166 36.0141 32.6516 36.1816C32.5447 36.4572 32.3645 36.3177 30.6846 34.6587Z" />
      <path d="M12.1598 37.8553C11.112 37.2988 9.55095 36.2799 8.4053 35.405C7.96322 35.0673 7.49016 34.7193 7.35405 34.6317L7.10657 34.4723L7.11444 24.1166C7.12297 12.9153 7.13244 12.6857 7.55258 13.4625C7.6167 13.581 8.18573 14.2164 8.81712 14.8745C9.90417 16.0075 12.3603 18.7622 12.8809 19.4324L13.1215 19.7421L13.1089 29.0399C13.102 34.1536 13.0884 38.3368 13.0787 38.3359C13.069 38.3351 12.6555 38.1187 12.1598 37.8553Z" />
      <path d="M18.8394 39.8755C17.7325 39.7254 15.6645 39.2995 15.5559 39.1993C15.4369 39.0895 15.3305 28.488 15.4156 25.222L15.494 22.2168L15.7731 22.5753C15.9266 22.7725 17.5489 24.4584 19.3781 26.3216C23.0685 30.0808 24.7399 31.8228 26.8414 34.1005C28.5612 35.9644 29.4199 36.828 29.9123 37.189C30.5075 37.6253 30.4058 37.6981 27.8694 38.652C24.8338 39.7936 21.5333 40.2408 18.8394 39.8755Z" />
    </svg>
  );
};
