"use client";

import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { IconBell, IconX } from "@tabler/icons-react";
import { getUnreadCount, fetchNotifications, markAsRead, markAllAsRead } from "@/lib/actions/notifications";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { usePathname, useRouter } from "next/navigation";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
}

interface PanelPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

const PANEL_WIDTH = 320;
const PANEL_MAX_HEIGHT = 384;
const PANEL_GAP = 8;

export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [panelStyle, setPanelStyle] = useState<PanelPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hasFocusedPanelRef = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    getUnreadCount().then(setUnread);
    const interval = setInterval(() => getUnreadCount().then(setUnread), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const edgePadding = viewportWidth < 640 ? 16 : 12;
    const width = viewportWidth < 640
      ? Math.max(0, viewportWidth - edgePadding * 2)
      : Math.min(PANEL_WIDTH, viewportWidth - edgePadding * 2);
    const left = viewportWidth < 640
      ? edgePadding
      : Math.min(
          Math.max(rect.right - width, edgePadding),
          Math.max(edgePadding, viewportWidth - width - edgePadding),
        );

    let top = rect.bottom + PANEL_GAP;
    let availableBelow = viewportHeight - top - edgePadding;
    let maxHeight = Math.min(PANEL_MAX_HEIGHT, availableBelow);

    if (maxHeight < 180) {
      const availableAbove = rect.top - PANEL_GAP - edgePadding;
      if (availableAbove > availableBelow) {
        maxHeight = Math.min(PANEL_MAX_HEIGHT, availableAbove);
        top = Math.max(edgePadding, rect.top - PANEL_GAP - maxHeight);
      } else {
        top = Math.max(edgePadding, viewportHeight - edgePadding - Math.min(PANEL_MAX_HEIGHT, Math.max(180, availableBelow)));
      }
    }

    setPanelStyle({
      top: Math.max(edgePadding, top),
      left,
      width,
      maxHeight: Math.max(160, maxHeight),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      hasFocusedPanelRef.current = false;
      setPanelStyle(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  useLayoutEffect(() => {
    if (open && panelStyle && !hasFocusedPanelRef.current) {
      hasFocusedPanelRef.current = true;
      panelRef.current?.focus({ preventScroll: true });
    }
  }, [open, panelStyle]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, close, updatePosition]);

  const handleOpen = async () => {
    if (open) {
      close();
      return;
    }
    setOpen(true);
    setLoading(true);
    try {
      const list = await fetchNotifications(10);
      setNotifications(list);
    } finally {
      setLoading(false);
    }
  };

  const handleClick = async (n: Notification) => {
    if (!n.readAt) {
      await markAsRead(n.id);
      setUnread((prev) => Math.max(0, prev - 1));
      setNotifications((prev) => prev.map((x) => x.id === n.id ? { ...x, readAt: new Date() } : x));
    }
    if (n.link) router.push(n.link);
    setOpen(false);
  };

  const handleMarkAll = async () => {
    await markAllAsRead();
    setUnread(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date() })));
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl hover:bg-neutral-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="notifications-panel"
      >
        <IconBell size={20} className="text-neutral-600" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-4 h-4 px-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center" aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && typeof document !== "undefined" ? createPortal(
        <div
          id="notifications-panel"
          ref={panelRef}
          role="dialog"
          aria-label="Notifications"
          tabIndex={-1}
          style={panelStyle ?? { top: 0, left: 0, width: PANEL_WIDTH, maxHeight: PANEL_MAX_HEIGHT, visibility: "hidden" }}
          className="fixed z-[60] bg-white border border-border rounded-xl shadow-lg flex flex-col overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border shrink-0">
            <p className="text-sm font-semibold text-primary">Notifications</p>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button onClick={handleMarkAll} className="text-xs text-brand hover:text-brand-hover font-medium">
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={close}
                aria-label="Close notifications"
                className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-50 hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <IconX size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {loading ? (
              <div className="p-6 text-center text-sm text-neutral-400">
                Loading...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-neutral-400">
                No notifications
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={cn(
                    "w-full text-left px-4 py-3 border-b border-border last:border-0 hover:bg-neutral-50 transition-colors",
                    !n.readAt && "bg-brand/5"
                  )}
                >
                  <p className={cn("text-sm", !n.readAt ? "font-semibold text-primary" : "font-medium text-neutral-600")}>
                    {n.title}
                  </p>
                  {n.body && (
                    <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{n.body}</p>
                  )}
                  <p className="text-[10px] text-neutral-400 mt-1">
                    {format(new Date(n.createdAt), "MMM d, HH:mm")}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
