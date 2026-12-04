import { useCallback, useEffect, useMemo, useState } from "react";
import { listNotifications } from "../api/notifications";
import { msg } from "../api/http";
import { useAuth } from "./AuthContext";
import NotificationsContext from "./notifications-context";
import { EMPTY_CATEGORY_COUNTS, getNotificationCategory } from "../utils/notifications";

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [categoryUnreadCounts, setCategoryUnreadCounts] = useState(EMPTY_CATEGORY_COUNTS);
  const [refreshError, setRefreshError] = useState("");

  const refreshUnreadCount = useCallback(async () => {
    if (!user?.id) return 0;

    try {
      const response = await listNotifications({ limit: 1 });
      const count = response.unreadCount ?? 0;
      setUnreadCount(count);
      if (response.categoryUnreadCounts) {
        setCategoryUnreadCounts({
          ...EMPTY_CATEGORY_COUNTS,
          ...response.categoryUnreadCounts,
        });
      } else {
        setCategoryUnreadCounts(EMPTY_CATEGORY_COUNTS);
      }
      setRefreshError("");
      return count;
    } catch (error) {
      setRefreshError(msg(error));
      throw error;
    }
  }, [user?.id]);

  const markReadLocally = useCallback((notification) => {
    if (!notification || notification.isRead) return;
    const category = getNotificationCategory(notification);
    setUnreadCount((count) => Math.max(0, count - 1));
    setCategoryUnreadCounts((counts) => ({
      ...counts,
      [category]: Math.max(0, (counts[category] ?? 0) - 1),
    }));
  }, []);

  const markAllReadLocally = useCallback((category = null) => {
    if (!category) {
      setUnreadCount(0);
      setCategoryUnreadCounts(EMPTY_CATEGORY_COUNTS);
      return;
    }
    setCategoryUnreadCounts((counts) => {
      const cleared = counts[category] ?? 0;
      setUnreadCount((total) => Math.max(0, total - cleared));
      return { ...counts, [category]: 0 };
    });
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;

    let active = true;
    const refresh = () => {
      if (active) refreshUnreadCount().catch(() => {});
    };

    refresh();
    const timer = setInterval(refresh, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [refreshUnreadCount, user?.id]);

  const value = useMemo(
    () => ({
      unreadCount: user?.id ? unreadCount : 0,
      categoryUnreadCounts: user?.id ? categoryUnreadCounts : EMPTY_CATEGORY_COUNTS,
      refreshError: user?.id ? refreshError : "",
      refreshUnreadCount,
      markReadLocally,
      markAllReadLocally,
    }),
    [
      categoryUnreadCounts,
      markAllReadLocally,
      markReadLocally,
      refreshError,
      refreshUnreadCount,
      unreadCount,
      user?.id,
    ],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
