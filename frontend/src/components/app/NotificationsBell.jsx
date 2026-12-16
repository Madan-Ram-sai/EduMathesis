import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellCheck, MoreHorizontal } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../api/notifications";
import { msg } from "../../api/http";
import { useNotifications } from "../../context/useNotifications";
import { useToast } from "../../context/ToastContext";
import {
  NOTIFICATION_CATEGORIES,
  formatNotificationTime,
  getNotificationCategory,
  getNotificationDestination,
  getNotificationDetails,
} from "../../utils/notifications";

const POPOVER_LIMIT = 20;

export default function NotificationsBell() {
  const {
    unreadCount,
    categoryUnreadCounts,
    refreshError,
    refreshUnreadCount,
    markReadLocally,
    markAllReadLocally,
  } = useNotifications();
  const toast = useToast();
  const navigate = useNavigate();
  const { key: locationKey } = useLocation();

  const [openForLocation, setOpenForLocation] = useState(null);
  const [activeTab, setActiveTab] = useState("requests");
  const [reloadKey, setReloadKey] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [feedState, setFeedState] = useState({
    key: "",
    items: [],
    error: "",
  });

  const containerRef = useRef(null);
  const bellRef = useRef(null);
  const tabRefs = useRef({});

  const open = openForLocation === locationKey;
  const requestKey = `${activeTab}:${reloadKey}`;
  const hasCurrentFeed = feedState.key === requestKey;
  const items = hasCurrentFeed ? feedState.items : [];
  const loading = open && !hasCurrentFeed;
  const error = hasCurrentFeed ? feedState.error : "";

  const label = refreshError
    ? `Notifications. ${refreshError}`
    : unreadCount
      ? `Notifications, ${unreadCount} unread`
      : "Notifications";

  useEffect(() => {
    if (!open) return undefined;

    let active = true;
    listNotifications({ category: activeTab, limit: POPOVER_LIMIT, offset: 0 })
      .then((result) => {
        if (!active) return;
        const filtered = (result.notifications ?? []).filter(
          (item) => getNotificationCategory(item) === activeTab,
        );
        setFeedState({
          key: requestKey,
          items: filtered,
          error: "",
        });
      })
      .catch((requestError) => {
        if (!active) return;
        setFeedState({
          key: requestKey,
          items: [],
          error: msg(requestError),
        });
      });

    return () => {
      active = false;
    };
  }, [activeTab, open, requestKey]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpenForLocation(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenForLocation(null);
        bellRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const togglePopover = () => {
    if (open) {
      setOpenForLocation(null);
      return;
    }

    const firstUnread = NOTIFICATION_CATEGORIES.find(
      (cat) => (categoryUnreadCounts[cat.id] ?? 0) > 0,
    );
    setActiveTab(firstUnread?.id ?? "requests");
    setReloadKey((key) => key + 1);
    setOpenForLocation(locationKey);
    refreshUnreadCount().catch(() => {});
  };

  const handleTabKeyDown = (event) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;

    event.preventDefault();
    const currentIndex = NOTIFICATION_CATEGORIES.findIndex((cat) => cat.id === activeTab);
    let nextIndex = currentIndex;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % NOTIFICATION_CATEGORIES.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + NOTIFICATION_CATEGORIES.length) % NOTIFICATION_CATEGORIES.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = NOTIFICATION_CATEGORIES.length - 1;
    }

    const nextCategory = NOTIFICATION_CATEGORIES[nextIndex].id;
    setActiveTab(nextCategory);
    tabRefs.current[nextCategory]?.focus();
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      markAllReadLocally();
      setFeedState((current) => ({
        ...current,
        items: current.items.map((item) => ({ ...item, isRead: true })),
      }));
      await refreshUnreadCount().catch(() => {});
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenFullPage = () => {
    setOpenForLocation(null);
    navigate("/notifications");
  };

  const handleItemClick = async (notification) => {
    const destination = getNotificationDestination(notification);
    if (!notification.isRead) {
      setBusyId(notification.id);
      try {
        await markNotificationRead(notification.id);
        markReadLocally(notification);
        setFeedState((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.id === notification.id ? { ...item, isRead: true } : item,
          ),
        }));
        refreshUnreadCount().catch(() => {});
      } catch (requestError) {
        toast.err(msg(requestError));
        setBusyId("");
        return;
      } finally {
        setBusyId("");
      }
    }

    if (destination) {
      setOpenForLocation(null);
      navigate(destination);
    }
  };

  const activeCategory =
    NOTIFICATION_CATEGORIES.find((cat) => cat.id === activeTab) ?? NOTIFICATION_CATEGORIES[0];

  return (
    <div className="notifications-anchor" ref={containerRef}>
      <button
        ref={bellRef}
        type="button"
        className={`notifications-bell icon-btn ${open ? "active" : ""}`}
        onClick={togglePopover}
        aria-expanded={open}
        aria-label={label}
        title={label}
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="notifications-badge" aria-hidden="true">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.section
            className="notifications-popover glass"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          >
            <header className="notifications-popover-head">
              <div
                className="notifications-popover-tabs"
                role="tablist"
                aria-label="Notification categories"
                onKeyDown={handleTabKeyDown}
              >
                {NOTIFICATION_CATEGORIES.map((category) => {
                  const selected = activeTab === category.id;
                  const hasUnread = (categoryUnreadCounts[category.id] ?? 0) > 0;
                  return (
                    <button
                      key={category.id}
                      ref={(node) => {
                        tabRefs.current[category.id] = node;
                      }}
                      type="button"
                      role="tab"
                      id={`notif-tab-${category.id}`}
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      className="notifications-popover-tab"
                      onClick={() => setActiveTab(category.id)}
                    >
                      <span>{category.label}</span>
                      {hasUnread && (
                        <span
                          className="notifications-popover-tab-dot"
                          aria-label="Unread notifications"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="notifications-popover-actions">
                <button
                  type="button"
                  className="notifications-popover-icon-btn"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0 || markingAll}
                  aria-label="Mark all notifications as read"
                  title="Mark all as read"
                >
                  <BellCheck size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="notifications-popover-icon-btn"
                  onClick={handleOpenFullPage}
                  aria-label="Open full notifications page"
                  title="View all notifications"
                >
                  <MoreHorizontal size={18} aria-hidden="true" />
                </button>
              </div>
            </header>

            <div
              className="notifications-popover-body"
              role="tabpanel"
              aria-labelledby={`notif-tab-${activeCategory.id}`}
              tabIndex={items.length === 0 ? 0 : undefined}
            >
              {loading ? (
                <div className="notifications-popover-state" role="status">
                  <span className="spin" />
                  <p>Loading {activeCategory.label.toLowerCase()}…</p>
                </div>
              ) : error ? (
                <div className="notifications-popover-state">
                  <p className="notifications-popover-error">{error}</p>
                  <button
                    type="button"
                    className="linkish"
                    onClick={() => setReloadKey((key) => key + 1)}
                  >
                    Try again
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="notifications-popover-state">
                  <div className="notifications-popover-empty-icon">
                    <Bell size={20} aria-hidden="true" />
                  </div>
                  <strong>{activeCategory.emptyTitle}</strong>
                  <p>{activeCategory.emptyBody}</p>
                </div>
              ) : (
                <div className="notifications-popover-list">
                  {items.map((notification) => {
                    const details = getNotificationDetails(notification.type);
                    const Icon = details.icon;
                    const activityAt = notification.updatedAt || notification.createdAt;
                    const compactTime = formatNotificationTime(activityAt, {
                      compact: true,
                    });
                    return (
                      <button
                        key={notification.id}
                        type="button"
                        className={`notifications-popover-item ${notification.isRead ? "" : "unread"}`}
                        onClick={() => handleItemClick(notification)}
                        disabled={busyId === notification.id}
                      >
                        <span className={`notifications-popover-item-icon ${details.tint}`}>
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <span className="notifications-popover-item-copy">
                          <span className="notifications-popover-item-msg">
                            {notification.message}
                          </span>
                        </span>
                        <span className="notifications-popover-item-meta">
                          {notification.unreadCount > 1 && (
                            <span className="notifications-popover-group-count">
                              {notification.unreadCount}
                            </span>
                          )}
                          <time dateTime={activityAt}>{compactTime}</time>
                          {!notification.isRead && (
                            <span className="notifications-popover-unread-dot" aria-label="Unread" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
