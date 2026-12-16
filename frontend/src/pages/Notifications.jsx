import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, Bell, BellOff, Check, CheckCheck, RefreshCw, Trash2 } from "lucide-react";
import {
  deleteNotification,
  listMutedCommunities,
  listMutedContent,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  muteCommunity,
  muteContent,
  unmuteCommunity,
  unmuteContent,
} from "../api/notifications";
import { msg } from "../api/http";
import { useNotifications } from "../context/useNotifications";
import { useToast } from "../context/ToastContext";
import Alert from "../components/ui/Alert";
import GlassCard from "../components/ui/GlassCard";
import {
  NOTIFICATION_CATEGORIES,
  formatNotificationTime,
  getNotificationCategory,
  getNotificationDestination,
  getNotificationDetails,
  getNotificationMuteTarget,
} from "../utils/notifications";

const PAGE_SIZE = 20;

const CATEGORY_TABS = [
  { id: "all", label: "All" },
  ...NOTIFICATION_CATEGORIES.map(({ id, label }) => ({ id, label })),
];

function NotificationItem({
  notification,
  busy,
  muteBusy,
  isTargetMuted,
  muteTarget,
  onMarkRead,
  onOpen,
  onDelete,
  onToggleMute,
}) {
  const navigate = useNavigate();
  const details = getNotificationDetails(notification.type);
  const Icon = details.icon;
  const destination = getNotificationDestination(notification);
  const activityAt = notification.updatedAt || notification.createdAt;

  const handleCardClick = (event) => {
    if (!destination || busy) return;
    if (event.target.closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    if (!notification.isRead) {
      onOpen(notification);
    }
    navigate(destination);
  };

  return (
    <article
      className={`notification-item ${notification.isRead ? "" : "unread"} ${destination ? "clickable" : ""}`}
      onClick={destination ? handleCardClick : undefined}
    >
      <div className={`notification-type-icon ${details.tint}`}>
        <Icon size={19} aria-hidden="true" />
      </div>
      <div className="notification-copy">
        <div className="notification-meta">
          <span className="notification-meta-label">
            {details.label}
            {notification.unreadCount > 1 && (
              <span className="notification-group-count">
                {notification.unreadCount} updates
              </span>
            )}
          </span>
          <time dateTime={activityAt}>
            {formatNotificationTime(activityAt)}
          </time>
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
          {muteTarget && (
            <button
              type="button"
              className={`notification-mute-btn ${isTargetMuted ? "muted" : ""}`}
              onClick={() => onToggleMute(muteTarget, isTargetMuted)}
              disabled={busy || muteBusy}
              aria-pressed={isTargetMuted}
            >
              {isTargetMuted ? <BellOff size={14} aria-hidden="true" /> : <Bell size={14} aria-hidden="true" />}
              {muteBusy
                ? "Saving…"
                : isTargetMuted
                  ? `Muted (${muteTarget.label})`
                  : `Mute ${muteTarget.label}`}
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
  const { unreadCount, categoryUnreadCounts, refreshUnreadCount } = useNotifications();
  const toast = useToast();
  const [category, setCategory] = useState("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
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
  const [mutedContentIds, setMutedContentIds] = useState(() => new Set());
  const [mutedCommunityIds, setMutedCommunityIds] = useState(() => new Set());
  const [mutingTargetKey, setMutingTargetKey] = useState("");
  const requestKey = `${category}:${unreadOnly}:${reloadKey}`;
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
      unreadOnly,
      ...(category !== "all" ? { category } : {}),
    })
      .then((result) => {
        if (!active) return;
        const rows =
          category === "all"
            ? result.notifications
            : result.notifications.filter((item) => getNotificationCategory(item) === category);
        setPageData({
          key: requestKey,
          notifications: rows,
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
  }, [category, requestKey, unreadOnly]);

  useEffect(() => {
    let active = true;
    Promise.all([listMutedContent(), listMutedCommunities()])
      .then(([contentRes, communityRes]) => {
        if (!active) return;
        setMutedContentIds(new Set(contentRes.contentIds || []));
        setMutedCommunityIds(new Set(communityRes.communityIds || []));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const activeCategoryUnread =
    category === "all" ? unreadCount : (categoryUnreadCounts[category] ?? 0);
  const visibleCount = unreadOnly ? activeCategoryUnread : totalCount;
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
        unreadOnly,
        ...(category !== "all" ? { category } : {}),
      });
      const rows =
        category === "all"
          ? result.notifications
          : result.notifications.filter((item) => getNotificationCategory(item) === category);
      setPageData((current) =>
        current.key === key
          ? {
              ...current,
              notifications: [...current.notifications, ...rows],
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
      await markAllNotificationsRead(category !== "all" ? { category } : undefined);
      await refreshUnreadCount().catch(() => {});
      toast.ok("Notifications marked as read.");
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

  const handleToggleMute = async (target, isMuted) => {
    const key = `${target.kind}:${target.id}`;
    if (mutingTargetKey) return;
    setMutingTargetKey(key);
    try {
      if (target.kind === "content") {
        if (isMuted) {
          await unmuteContent(target.id);
          setMutedContentIds((prev) => {
            const next = new Set(prev);
            next.delete(target.id);
            return next;
          });
          toast.ok("Unmuted notifications for this item.");
        } else {
          await muteContent(target.id);
          setMutedContentIds((prev) => new Set(prev).add(target.id));
          toast.ok("Muted notifications for this item.");
        }
      } else {
        if (isMuted) {
          await unmuteCommunity(target.id);
          setMutedCommunityIds((prev) => {
            const next = new Set(prev);
            next.delete(target.id);
            return next;
          });
          toast.ok("Community notifications unmuted.");
        } else {
          await muteCommunity(target.id);
          setMutedCommunityIds((prev) => new Set(prev).add(target.id));
          toast.ok("Community notifications muted.");
        }
      }
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setMutingTargetKey("");
    }
  };

  const activeCategoryMeta = NOTIFICATION_CATEGORIES.find((item) => item.id === category);

  return (
    <section className="notifications-page">
      <div className="notifications-heading">
        <div>
          <span className="notifications-eyebrow">YOUR UPDATES</span>
          <h1>Notifications</h1>
          <p>Keep up with requests, friend chats, and community updates.</p>
        </div>
        <button
          type="button"
          className="btn sm ghost notifications-read-all"
          onClick={handleMarkAllRead}
          disabled={activeCategoryUnread === 0 || busyAction === "read-all"}
        >
          <CheckCheck size={17} aria-hidden="true" />
          {busyAction === "read-all"
            ? "Marking…"
            : category === "all"
              ? "Mark all as read"
              : `Mark ${activeCategoryMeta?.label.toLowerCase()} read`}
        </button>
      </div>

      <GlassCard className="notifications-panel">
        <div className="notifications-toolbar">
          <div className="notifications-tabs" role="tablist" aria-label="Notification categories">
            {CATEGORY_TABS.map((tab) => {
              const tabUnread =
                tab.id === "all" ? unreadCount : (categoryUnreadCounts[tab.id] ?? 0);
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={category === tab.id}
                  className={category === tab.id ? "active" : ""}
                  key={tab.id}
                  onClick={() => setCategory(tab.id)}
                >
                  {tab.label}
                  {tabUnread > 0 && <span>{tabUnread}</span>}
                </button>
              );
            })}
          </div>
          <div className="notifications-toolbar-actions">
            <button
              type="button"
              className={`notifications-unread-toggle ${unreadOnly ? "active" : ""}`}
              aria-pressed={unreadOnly}
              onClick={() => setUnreadOnly((value) => !value)}
            >
              Unread only
            </button>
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
            <h2>
              {unreadOnly
                ? "You're all caught up"
                : activeCategoryMeta?.emptyTitle ?? "No notifications yet"}
            </h2>
            <p>
              {unreadOnly
                ? "There are no unread updates right now."
                : activeCategoryMeta?.emptyBody ??
                  "Updates about your communities and account will show up here."}
            </p>
          </div>
        ) : (
          <div className="notification-list">
            {notifications.map((notification) => {
              const muteTarget = getNotificationMuteTarget(notification);
              const isTargetMuted = muteTarget
                ? muteTarget.kind === "content"
                  ? mutedContentIds.has(muteTarget.id)
                  : mutedCommunityIds.has(muteTarget.id)
                : false;
              const targetKey = muteTarget ? `${muteTarget.kind}:${muteTarget.id}` : "";
              return (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  busy={busyId === notification.id}
                  muteBusy={!!targetKey && mutingTargetKey === targetKey}
                  isTargetMuted={isTargetMuted}
                  muteTarget={muteTarget}
                  onOpen={handleOpen}
                  onMarkRead={handleMarkRead}
                  onDelete={handleDelete}
                  onToggleMute={handleToggleMute}
                />
              );
            })}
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
