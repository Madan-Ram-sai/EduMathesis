import { useCallback, useEffect, useMemo, useState } from "react";
import { listNotifications } from "../api/notifications";
import { msg } from "../api/http";
import { useAuth } from "./AuthContext";
import NotificationsContext from "./notifications-context";

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshError, setRefreshError] = useState("");

  const refreshUnreadCount = useCallback(async () => {
    if (!user?.id) return 0;

    try {
      const { unreadCount: count } = await listNotifications({ limit: 1 });
      setUnreadCount(count);
      setRefreshError("");
      return count;
    } catch (error) {
      setRefreshError(msg(error));
      throw error;
    }
  }, [user?.id]);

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
      refreshError: user?.id ? refreshError : "",
      refreshUnreadCount,
    }),
    [refreshError, refreshUnreadCount, unreadCount, user?.id],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}
