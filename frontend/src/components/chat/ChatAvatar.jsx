import Avatar from "../ui/Avatar";

export default function ChatAvatar({
  user,
  size = 44,
  online = false,
  showStatus = true,
  className = "",
}) {
  return (
    <span
      className={`chat-avatar ${showStatus ? "has-status" : ""} ${online ? "is-online" : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      <Avatar user={user} size={size} />
      {showStatus && <span className="chat-avatar-dot" aria-hidden="true" />}
    </span>
  );
}
