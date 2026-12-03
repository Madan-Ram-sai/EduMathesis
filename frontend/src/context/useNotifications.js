import { useContext } from "react";
import NotificationsContext from "./notifications-context";

export const useNotifications = () => useContext(NotificationsContext);
