import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  CircleHelp,
  GraduationCap,
  MessageCircle,
  RefreshCw,
  Trash2,
  Video,
} from "lucide-react";
import {
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications";
import { msg } from "../api/http";
import { useNotifications } from "../context/useNotifications";
import { useToast } from "../context/ToastContext";
import Alert from "../components/ui/Alert";
import GlassCard from "../components/ui/GlassCard";

const PAGE_SIZE = 20;

const typeDetails = {
  new_assignment: { label: "New assignment", icon: CheckCheck, tint: "sky" },
  new_video: { label: "New video", icon: Video, tint: "mint" },
  doubt_reply: { label: "Doubt reply", icon: MessageCircle, tint: "lilac" },
  chat_request: { label: "Chat request", icon: MessageCircle, tint: "rose" },
  teacher_approved: { label: "Teacher request approved", icon: GraduationCap, tint: "mint" },
  teacher_rejected: { label: "Teacher request update", icon: GraduationCap, tint: "coral" },
};

function getDestination(notification) {
  if (notification.refType === "teacher_request") return "/become-teacher";
  if (notification.communityId) return `/communities/${notification.communityId}`;
  if (["video", "post", "content"].includes(notification.refType)) {
    return `/content/${notification.refId}`;
  }
  if (notification.refType === "community") {
    return `/communities/${notification.refId}`;
  }
  return null;
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function NotificationItem({ notification, busy, onMarkRead, onOpen, onDelete }) {
  const details = typeDetails[notification.type] ?? {
    label: "Notification",
    icon: CircleHelp,
    tint: "sky",
  };
  const Icon = details.icon;
  const destination = getDestination(notification);

  return (
    <article className={`notification-item ${notification.isRead ? "" : "unread"}`}>
      <div className={`notification-type-icon ${details.tint}`}>
        <Icon size={19} aria-hidden="true" />
      </div>
      <div className="notification-copy">
        <div className="notification-meta">
          <span>{details.label}</span>
          <time dateTime={notification.createdAt}>{formatTime(notification.createdAt)}</time>
        </div>
        <p>{notification.message}</p>
        <div className="notification-actions">
          {destination && (
            <Link
              to={destination}
              className="notification-open"
              onClick={() => !notification.isRead && onOpen(notification)}
            >
              View details <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          )}
          {!notification.isRead && (
            <button type="button" onClick={() => onMarkRead(notification)} disabled={busy}>
              <Check size={14} aria-hidden="true" /> Mark read
            </button>
          )}
          <button
            type="button"
            className="notification-delete"
            onClick={() => onDelete(notification)}
            disabled={busy}
            aria-label="Delete notification"
            title="Delete notification"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      {!notification.isRead && <span className="notification-unread-dot" aria-label="Unread" />}
    </article>
  );
}

export default function Notifications() {
  const { unreadCount, refreshUnreadCount } = useNotifications();
  const toast = useToast();
  const [filter, setFilter] = useState("all");
  const [pageData, setPageData] = useState({
    key: "",
    notifications: [],
    totalCount: 0,
    loadingMore: false,
    error: "",
  });
  const [busyId, setBusyId] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${filter}:${reloadKey}`;
  const hasCurrentPage = pageData.key === requestKey;
  const notifications = hasCurrentPage ? pageData.notifications : [];
  const totalCount = hasCurrentPage ? pageData.totalCount : 0;
  const loading = !hasCurrentPage;
  const loadingMore = hasCurrentPage && pageData.loadingMore;
  const error = hasCurrentPage ? pageData.error : "";

  useEffect(() => {
    let active = true;
    listNotifications({
      limit: PAGE_SIZE,
      offset: 0,
      unreadOnly: filter === "unread",
    })
      .then((result) => {
        if (!active) return;
        setPageData({
          key: requestKey,
          notifications: result.notifications,
          totalCount: result.totalCount,
          loadingMore: false,
          error: "",
        });
      })
      .catch((requestError) => {
        if (active) {
          setPageData({
            key: requestKey,
            notifications: [],
            totalCount: 0,
            loadingMore: false,
            error: msg(requestError),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [filter, requestKey]);

  const visibleCount = filter === "unread" ? unreadCount : totalCount;
  const hasMore = notifications.length < visibleCount;
  const countsLabel = `${visibleCount} ${visibleCount === 1 ? "notification" : "notifications"}`;

  const reload = () => setReloadKey((key) => key + 1);
  const handleRefresh = () => {
    reload();
    refreshUnreadCount().catch(() => {});
  };

  const handleOpen = async (notification) => {
    try {
      await markNotificationRead(notification.id);
    } catch (requestError) {
      toast.err(msg(requestError));
      return;
    }

    refreshUnreadCount().catch(() => {});
  };

  const loadMore = async () => {
    const key = requestKey;
    setPageData((current) =>
      current.key === key ? { ...current, loadingMore: true, error: "" } : current,
    );
    try {
      const result = await listNotifications({
        limit: PAGE_SIZE,
        offset: notifications.length,
        unreadOnly: filter === "unread",
      });
      setPageData((current) =>
        current.key === key
          ? {
              ...current,
              notifications: [...current.notifications, ...result.notifications],
              totalCount: result.totalCount,
              loadingMore: false,
            }
          : current,
      );
    } catch (requestError) {
      setPageData((current) =>
        current.key === key
          ? { ...current, loadingMore: false, error: msg(requestError) }
          : current,
      );
    }
  };

  const handleMarkRead = async (notification) => {
    setBusyId(notification.id);
    try {
      await markNotificationRead(notification.id);
      await refreshUnreadCount().catch(() => {});
      toast.ok("Notification marked as read.");
      reload();
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setBusyId("");
    }
  };

  const handleMarkAllRead = async () => {
    setBusyAction("read-all");
    try {
      await markAllNotificationsRead();
      await refreshUnreadCount().catch(() => {});
      toast.ok("All notifications marked as read.");
      reload();
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setBusyAction("");
    }
  };

  const handleDelete = async (notification) => {
    setBusyId(notification.id);
    try {
      await deleteNotification(notification.id);
      await refreshUnreadCount().catch(() => {});
      toast.ok("Notification deleted.");
      reload();
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setBusyId("");
    }
  };

  return (
    <section className="notifications-page">
      <div className="notifications-heading">
        <div>
          <span className="notifications-eyebrow">YOUR UPDATES</span>
          <h1>Notifications</h1>
          <p>Keep up with new videos, community activity, and account updates.</p>
        </div>
        <button
          type="button"
          className="btn sm ghost notifications-read-all"
          onClick={handleMarkAllRead}
          disabled={unreadCount === 0 || busyAction === "read-all"}
        >
          <CheckCheck size={17} aria-hidden="true" />
          {busyAction === "read-all" ? "Marking…" : "Mark all as read"}
        </button>
      </div>

      <GlassCard className="notifications-panel">
        <div className="notifications-toolbar">
          <div className="notifications-tabs" role="tablist" aria-label="Notification filter">
            {[
              { id: "all", label: "All", count: totalCount },
              { id: "unread", label: "Unread", count: unreadCount },
            ].map((tab) => (
              <button
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                className={filter === tab.id ? "active" : ""}
                key={tab.id}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}<span>{tab.count}</span>
              </button>
            ))}
          </div>
          <div className="notifications-toolbar-actions">
            <span className="notifications-count">{countsLabel}</span>
            <button type="button" className="notifications-refresh" onClick={handleRefresh}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="notifications-error">
            <Alert>{error}</Alert>
            <button type="button" className="linkish" onClick={reload}>Try again</button>
          </div>
        )}

        {loading ? (
          <div className="notifications-state" role="status">
            <span className="spin big" />
            <p>Loading your notifications…</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="notifications-state">
            <div className="notifications-empty-icon"><Bell size={24} aria-hidden="true" /></div>
            <h2>{filter === "unread" ? "You're all caught up" : "No notifications yet"}</h2>
            <p>
              {filter === "unread"
                ? "There are no unread updates right now."
                : "Updates about your communities and account will show up here."}
            </p>
          </div>
        ) : (
          <div className="notification-list">
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                busy={busyId === notification.id}
                onOpen={handleOpen}
                onMarkRead={handleMarkRead}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        {!loading && hasMore && notifications.length > 0 && (
          <div className="notifications-load-more">
            <button
              type="button"
              className="btn sm ghost"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        )}
      </GlassCard>
    </section>
  );
}
