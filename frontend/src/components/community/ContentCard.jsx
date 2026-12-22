import { Link, useNavigate } from "react-router-dom";
import { Bell, BellOff, CalendarDays, ExternalLink, FileText, Trash2, Video } from "lucide-react";
import Avatar from "../ui/Avatar";
import GlassCard from "../ui/GlassCard";
import RichText from "../ui/RichText";
import { fmtDate } from "../../utils/validate";
import { AssignmentCard } from "./AssignmentsTab";
import CommentPill from "../discussion/CommentPill";

export default function ContentCard({
  item,
  currentUser,
  onDelete,
  showDetailsLink = true,
  isMuted = false,
  busyMute = false,
  onToggleMute,
  onUpdated,
  notificationOnly = false,
}) {
  const navigate = useNavigate();

  if (notificationOnly && ["video", "note", "assignment"].includes(item.type)) {
    const isAssignment = item.type === "assignment";
    const isVideo = item.type === "video";
    const title = isAssignment ? item.title : item.title;
    const description = item.description?.trim();
    const target = isAssignment
      ? `/communities/${item.communityId}?tab=assignments&assignment=${item.id}`
      : `/communities/${item.communityId}?tab=lessons${item.lessonId ? `&lesson=${item.lessonId}&resource=${isVideo ? "video" : "note"}` : ""}`;
    const Icon = isAssignment ? FileText : isVideo ? Video : FileText;
    const label = isAssignment ? "New assignment uploaded" : isVideo ? "New video uploaded" : "New PDF note uploaded";

    return (
      <GlassCard
        as="article"
        className={`content-card content-notification ${showDetailsLink ? "clickable" : ""}`}
        onClick={() => showDetailsLink && navigate(target)}
      >
        <div className="content-card-header">
          <Avatar user={item.author} size={42} />
          <div className="content-author">
            <b>{item.author?.name || "Community member"}</b>
            <small><CalendarDays size={13} /> {fmtDate(item.createdAt)} · {item.author?.role || "member"}</small>
          </div>
          <span className={`content-label ${isAssignment ? "assignment" : isVideo ? "video" : "note"}`}>{label}</span>
        </div>
        <div className="content-notification-body">
          <span className="content-notification-icon"><Icon size={22} /></span>
          <div>
            <b>{title}</b>
            {description && <p>{description.length > 120 ? `${description.slice(0, 117)}…` : description}</p>}
          </div>
        </div>
        <div className="content-card-actions">
          <Link className="soft" to={target} onClick={(event) => event.stopPropagation()}>
            Open {isAssignment ? "assignment" : "lesson"}
          </Link>
          {isVideo && <CommentPill item={item} />}
          {onToggleMute && (
            <button
              type="button"
              className={`mute-btn ${isMuted ? "muted" : ""}`}
              onClick={(event) => { event.stopPropagation(); onToggleMute(item); }}
              disabled={busyMute}
              aria-pressed={isMuted}
            >
              {isMuted ? <BellOff size={15} /> : <Bell size={15} />}
              {busyMute ? "Saving…" : isMuted ? "Muted" : "Mute"}
            </button>
          )}
        </div>
      </GlassCard>
    );
  }

  if (item.type === "assignment") {
    const isTeacher = currentUser?.role === "admin" || currentUser?.role === "teacher";
    return (
      <AssignmentCard
        item={item}
        currentUser={currentUser}
        isTeacher={isTeacher}
        communityId={item.communityId}
        isMuted={isMuted}
        busyMute={busyMute}
        onToggleMute={onToggleMute}
        onDelete={onDelete}
        onUpdated={onUpdated}
        showDetailsLink={showDetailsLink}
      />
    );
  }

  const canDelete = currentUser && (currentUser.role === "admin" || currentUser.id === item.author?.id);

  const handleCardClick = (event) => {
    if (!showDetailsLink) return;
    if (event.target.closest("a, button, video, input, select, textarea, label")) return;
    if (window.getSelection()?.toString()) return;
    navigate(`/content/${item.id}`);
  };

  return (
    <GlassCard
      as="article"
      className={`content-card content-${item.type} ${showDetailsLink ? "clickable" : ""}`}
      onClick={showDetailsLink ? handleCardClick : undefined}
    >
      <div className="content-card-header">
        <Avatar user={item.author} size={42} />
        <div className="content-author">
          <b>{item.author?.name || "Community member"}</b>
          <small><CalendarDays size={13} /> {fmtDate(item.createdAt)} · {item.author?.role || "member"}</small>
        </div>
        <span className={`content-label ${item.type === "video" ? "video" : item.type === "note" ? "note" : item.postType}`}>
          {item.type === "video" ? "Lesson video" : item.type === "note" ? "Lesson note" : item.postType}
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
      ) : item.type === "note" ? (
        <div className="content-body">
          <h3>{item.title}</h3>
          {item.description && <p>{item.description}</p>}
          <a className="content-note-link" href={item.fileUrl} target="_blank" rel="noreferrer">
            <span><FileText size={22} /></span>
            <b>Open PDF note</b>
            <ExternalLink size={15} />
          </a>
        </div>
      ) : (
        <div className="content-body">
          <RichText className="post-body">{item.body}</RichText>
        </div>
      )}

      <div className="content-card-actions">
        {showDetailsLink && <Link className="soft" to={`/content/${item.id}`}>Open details</Link>}
        {(item.type === "video" || item.type === "post") && <CommentPill item={item} />}
        <div className="content-card-buttons">
          {onToggleMute && (
            <button
              type="button"
              className={`mute-btn ${isMuted ? "muted" : ""}`}
              onClick={() => onToggleMute(item)}
              disabled={busyMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? "Unmute notifications for this content" : "Mute notifications for this content"}
              title={isMuted ? "Unmute notifications" : "Mute notifications"}
            >
              {isMuted ? <BellOff size={15} aria-hidden="true" /> : <Bell size={15} aria-hidden="true" />}
              {busyMute ? "Saving…" : isMuted ? "Muted" : "Mute"}
            </button>
          )}
          {canDelete && onDelete && (
            <button type="button" className="content-delete" onClick={() => onDelete(item)} aria-label="Delete content">
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>
      </div>
    </GlassCard>
  );
}
