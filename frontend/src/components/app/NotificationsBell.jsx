import { Bell } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useNotifications } from "../../context/useNotifications";

export default function NotificationsBell() {
  const { unreadCount, refreshError } = useNotifications();
  const label = refreshError
    ? `Notifications. ${refreshError}`
    : unreadCount
      ? `Notifications, ${unreadCount} unread`
      : "Notifications";

  return (
    <NavLink
      to="/notifications"
      className="notifications-bell icon-btn"
      aria-label={label}
      title={label}
    >
      <Bell size={19} aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="notifications-badge" aria-hidden="true">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </NavLink>
  );
}
