import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, GraduationCap, KeyRound, LogOut, MessagesSquare, Search, ShieldCheck, Sparkles, User, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/useChat";
import { useNotifications } from "../../context/useNotifications";
import Logo from "../ui/Logo";
import Blobs from "../ui/Blobs";
import Avatar from "../ui/Avatar";
import ThemeToggle from "../ui/ThemeToggle";
import NotificationsBell from "./NotificationsBell";

const pages = {
  "/": "home",
  "/profile": "profile",
  "/notifications": "notifications",
  "/teachers": "forgot",
  "/choose-teacher": "forgot",
  "/change-password": "change",
  "/become-teacher": "reset",
  "/admin": "requests",
  "/admin/teacher-requests": "requests",
  "/communities": "community",
  "/chats": "chats",
};

export default function AppShell() {
  const { user, signOut } = useAuth();
  const { attentionCount } = useChat();
  const { communityUnreadCounts } = useNotifications();
  const communityUnreadTotal = Object.values(communityUnreadCounts).reduce(
    (sum, count) => sum + count,
    0,
  );
  const { pathname, key: locationKey } = useLocation();
  const page = pathname.startsWith("/communities/") || pathname.startsWith("/content/")
    ? "community"
    : pathname.startsWith("/chats")
      ? "chats"
      : pages[pathname] || "home";
  const nav = useNavigate();
  const [openForLocation, setOpenForLocation] = useState(null);
  const open = openForLocation === locationKey;
  const menu = useRef(null);

  useEffect(() => {
    if (!open) return;
    const off = (e) => !menu.current?.contains(e.target) && setOpenForLocation(null);
    const esc = (e) => e.key === "Escape" && setOpenForLocation(null);
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const logout = async () => {
    await signOut();
    nav("/login", { replace: true });
  };

  return (
    <div className="page app-page" data-page={page}>
      <Blobs />
      <header className="topbar glass">
        <Logo />
        <nav className="topnav" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/teachers"><Search size={15} /> Teachers</NavLink>
          <NavLink to="/communities" className="topnav-communities">
            <Users size={15} /> Communities
            {communityUnreadTotal > 0 && (
              <span
                className="topnav-badge"
                aria-label={`${communityUnreadTotal} unread community updates`}
              >
                {communityUnreadTotal > 99 ? "99+" : communityUnreadTotal}
              </span>
            )}
          </NavLink>
          <NavLink to="/chats" className="topnav-chats">
            <MessagesSquare size={15} /> Chats
            {attentionCount > 0 && (
              <span
                className="topnav-badge chat-nav-badge"
                aria-label={`${attentionCount} unread chats or requests`}
              >
                {attentionCount > 99 ? "99+" : attentionCount}
              </span>
            )}
          </NavLink>
          {user.role === "admin" && <NavLink to="/admin"><ShieldCheck size={15} /> Admin</NavLink>}
        </nav>
        <div className="topright">
          <NotificationsBell />
          <ThemeToggle />
          <div className="menu" ref={menu}>
            <button type="button" className="me-btn" onClick={() => setOpenForLocation(open ? null : locationKey)} aria-expanded={open} aria-haspopup="menu">
              <Avatar user={user} size={34} />
              <span className="me-name">{user.name.split(" ")[0]}</span>
              <ChevronDown size={16} />
            </button>
            <AnimatePresence>
              {open && (
                <motion.div
                  className="dropdown glass"
                  role="menu"
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="dd-head">
                    <b>{user.name}</b>
                    <small>{user.email}</small>
                    <span className={`role ${user.role}`}>{user.role}</span>
                  </div>
                  <NavLink to="/choose-teacher" state={{ from: pathname }} role="menuitem"><Sparkles size={16} /> Choose teacher</NavLink>
                  <NavLink to="/profile" role="menuitem"><User size={16} /> Profile</NavLink>
                  <NavLink to="/change-password" role="menuitem"><KeyRound size={16} /> Change password</NavLink>
                  {user.role === "student" && <NavLink to="/become-teacher" role="menuitem"><GraduationCap size={16} /> Become a teacher</NavLink>}
                  <button type="button" role="menuitem" onClick={logout}><LogOut size={16} /> Log out</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <motion.main
        key={pathname}
        className="app-main"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Outlet />
      </motion.main>
    </div>
  );
}
