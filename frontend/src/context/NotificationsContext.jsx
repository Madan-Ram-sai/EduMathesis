import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listNotifications } from "../api/notifications";
import { msg } from "../api/http";
import { useAuth } from "./AuthContext";
import NotificationsContext from "./notifications-context";
import { EMPTY_CATEGORY_COUNTS, getNotificationCategory } from "../utils/notifications";

const EMPTY_MAP = {};

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [categoryUnreadCounts, setCategoryUnreadCounts] = useState(EMPTY_CATEGORY_COUNTS);
  const [communityUnreadCounts, setCommunityUnreadCounts] = useState(EMPTY_MAP);
  const [refreshError, setRefreshError] = useState("");
  const lastFetchRef = useRef(0);
  const communityUnreadRef = useRef(EMPTY_MAP);
  const categoryUnreadRef = useRef(EMPTY_CATEGORY_COUNTS);

  useEffect(() => {
    communityUnreadRef.current = communityUnreadCounts;
  }, [communityUnreadCounts]);

  useEffect(() => {
    categoryUnreadRef.current = categoryUnreadCounts;
  }, [categoryUnreadCounts]);

  const refreshUnreadCount = useCallback(async () => {
    if (!user?.id) return 0;

    lastFetchRef.current = Date.now();
    try {
      const response = await listNotifications({ limit: 1 });
      const count = response.unreadCount ?? 0;
      setUnreadCount(count);
      setCategoryUnreadCounts(
        response.categoryUnreadCounts
          ? { ...EMPTY_CATEGORY_COUNTS, ...response.categoryUnreadCounts }
          : EMPTY_CATEGORY_COUNTS,
      );
      setCommunityUnreadCounts(response.communityUnreadCounts ?? EMPTY_MAP);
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
    if (notification.communityId) {
      setCommunityUnreadCounts((counts) => {
        const current = counts[notification.communityId] ?? 0;
        if (current <= 0) return counts;
        const next = { ...counts };
        if (current === 1) delete next[notification.communityId];
        else next[notification.communityId] = current - 1;
        return next;
      });
    }
  }, []);

  const markAllReadLocally = useCallback((category = null) => {
    if (!category) {
      setUnreadCount(0);
      setCategoryUnreadCounts(EMPTY_CATEGORY_COUNTS);
      setCommunityUnreadCounts(EMPTY_MAP);
      return;
    }
    const cleared = categoryUnreadRef.current[category] ?? 0;
    setCategoryUnreadCounts((counts) => ({ ...counts, [category]: 0 }));
    if (cleared > 0) {
      setUnreadCount((total) => Math.max(0, total - cleared));
    }
    if (category === "community") {
      setCommunityUnreadCounts(EMPTY_MAP);
    }
  }, []);

  const markCommunityReadLocally = useCallback((communityId) => {
    if (!communityId) return;
    const cleared = communityUnreadRef.current[communityId] ?? 0;
    if (!cleared) return;

    setCommunityUnreadCounts((counts) => {
      if (!counts[communityId]) return counts;
      const next = { ...counts };
      delete next[communityId];
      return next;
    });
    setUnreadCount((total) => Math.max(0, total - cleared));
    setCategoryUnreadCounts((catCounts) => ({
      ...catCounts,
      community: Math.max(0, (catCounts.community ?? 0) - cleared),
    }));
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;

    let active = true;
    const refresh = () => {
      if (active) refreshUnreadCount().catch(() => {});
    };
    const refreshIfStale = () => {
      if (!active || document.visibilityState === "hidden") return;
      if (Date.now() - lastFetchRef.current > 5_000) {
        refresh();
      }
    };

    refresh();
    const timer = setInterval(refresh, 30_000);
    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [refreshUnreadCount, user?.id]);

  const value = useMemo(
    () => ({
      unreadCount: user?.id ? unreadCount : 0,
      categoryUnreadCounts: user?.id ? categoryUnreadCounts : EMPTY_CATEGORY_COUNTS,
      communityUnreadCounts: user?.id ? communityUnreadCounts : EMPTY_MAP,
      refreshError: user?.id ? refreshError : "",
      refreshUnreadCount,
      markReadLocally,
      markAllReadLocally,
      markCommunityReadLocally,
    }),
    [
      categoryUnreadCounts,
      communityUnreadCounts,
      markAllReadLocally,
      markCommunityReadLocally,
      markReadLocally,
      refreshError,
      refreshUnreadCount,
      unreadCount,
      user?.id,
    ],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
