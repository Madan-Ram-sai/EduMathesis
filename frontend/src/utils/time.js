// "just now", "5 min ago", "3 h ago", "2 d ago", then a normal date.
export const timeAgo = (value) => {
  if (!value) return "";
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 45) return "just now";
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  if (seconds < 86400 * 7) return `${Math.round(seconds / 86400)} d ago`;
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

export const fullDateTime = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";

// 95 -> "1:35", 3725 -> "1:02:05"
export const fmtClock = (total) => {
  if (!Number.isFinite(total)) return "";
  const s = Math.floor(total % 60);
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};

// "1:35" -> 95, "1:02:05" -> 3725, anything invalid -> null
export const parseClock = (text) => {
  const parts = text.split(":").map(Number);
  if (parts.some((n) => !Number.isInteger(n)) || parts.length < 2 || parts.length > 3) return null;
  if (parts.slice(1).some((n) => n > 59)) return null;
  return parts.reduce((total, n) => total * 60 + n, 0);
};
