import { Link } from "react-router-dom";
import { CalendarDays, Trash2 } from "lucide-react";
import Avatar from "../ui/Avatar";
import GlassCard from "../ui/GlassCard";
import { fmtDate } from "../../utils/validate";

export default function ContentCard({ item, currentUser, onDelete, showDetailsLink = true }) {
  const canDelete = currentUser && (currentUser.role === "admin" || currentUser.id === item.author?.id);

  return (
    <GlassCard as="article" className={`content-card content-${item.type}`}>
      <div className="content-card-header">
        <Avatar user={item.author} size={42} />
        <div className="content-author">
          <b>{item.author?.name || "Community member"}</b>
          <small><CalendarDays size={13} /> {fmtDate(item.createdAt)} · {item.author?.role || "member"}</small>
        </div>
        <span className={`content-label ${item.type === "video" ? "video" : item.postType}`}>
          {item.type === "video" ? "Lesson video" : item.postType}
        </span>
      </div>

      {item.type === "video" ? (
        <div className="content-body">
          <h3>{item.title}</h3>
          {item.description && <p>{item.description}</p>}
          <video className="community-video" controls playsInline preload="metadata" poster={item.thumbnailUrl || undefined}>
            <source src={item.videoUrl} />
            Your browser does not support video playback.
          </video>
        </div>
      ) : (
        <div className="content-body">
          <p className="post-body">{item.body}</p>
        </div>
      )}

      <div className="content-card-actions">
        {showDetailsLink && <Link className="soft" to={`/content/${item.id}`}>Open details</Link>}
        {canDelete && onDelete && (
          <button type="button" className="content-delete" onClick={() => onDelete(item)} aria-label="Delete content">
            <Trash2 size={16} /> Delete
          </button>
        )}
      </div>
    </GlassCard>
  );
}
