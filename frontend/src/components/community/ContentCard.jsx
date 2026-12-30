import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  BellOff,
  CalendarDays,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Pause,
  Play,
  Trash2,
  Video,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { useContextMenu } from "../../hooks/useContextMenu";
import { copyToClipboard } from "../../utils/clipboard";
import { downloadUrl, triggerDownload } from "../../utils/media";
import { fmtDate } from "../../utils/validate";
import Avatar from "../ui/Avatar";
import ContextMenu from "../ui/ContextMenu";
import GlassCard from "../ui/GlassCard";
import RichText from "../ui/RichText";
import PdfPreview from "../watch/PdfPreview";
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
  revealDelay = 0,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const videoRef = useRef(null);
  const [previewNote, setPreviewNote] = useState(null);
  const { menu, openMenu, closeMenu } = useContextMenu();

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
        className={`content-card content-notification reveal-card ${showDetailsLink ? "clickable" : ""}`}
        style={{ "--reveal-delay": `${revealDelay}ms` }}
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

  const copyLink = async (url, message) => {
    try {
      await copyToClipboard(url);
      toast.ok(message);
    } catch {
      toast.err("Couldn't copy the link");
    }
  };

  const openNoteMenu = (event, note) => {
    openMenu(event, {
      title: note.title,
      actions: [
        { label: "Preview note", icon: Eye, onSelect: () => setPreviewNote(note) },
        { label: "Download PDF", icon: Download, onSelect: () => triggerDownload(note.fileUrl) },
        {
          label: "Open in new tab",
          icon: ExternalLink,
          onSelect: () => window.open(note.fileUrl, "_blank", "noopener,noreferrer"),
        },
        { divider: true },
        { label: "Copy PDF link", icon: Link2, onSelect: () => copyLink(note.fileUrl, "PDF link copied") },
        showDetailsLink && {
          label: "Open details",
          icon: FileText,
          onSelect: () => navigate(`/content/${note.id}`),
        },
        onToggleMute && { divider: true },
        onToggleMute && {
          label: isMuted ? "Unmute notifications" : "Mute notifications",
          icon: isMuted ? Bell : BellOff,
          disabled: busyMute,
          onSelect: () => onToggleMute(note),
        },
        canDelete && onDelete && { divider: true },
        canDelete && onDelete && {
          label: "Delete note",
          icon: Trash2,
          danger: true,
          onSelect: () => onDelete(note),
        },
      ],
    });
  };

  const openVideoMenu = (event, video) => {
    const videoEl = videoRef.current;
    const paused = videoEl ? videoEl.paused : true;
    openMenu(event, {
      title: video.title,
      actions: [
        {
          label: paused ? "Play" : "Pause",
          icon: paused ? Play : Pause,
          onSelect: () => {
            if (!videoEl) return;
            if (paused) videoEl.play().catch(() => {});
            else videoEl.pause();
          },
        },
        { label: "Watch video page", icon: Video, onSelect: () => navigate(`/content/${video.id}`) },
        {
          label: "Copy video link",
          icon: Link2,
          onSelect: () => copyLink(`${window.location.origin}/content/${video.id}`, "Video link copied"),
        },
        video.videoUrl && {
          label: "Download video",
          icon: Download,
          onSelect: () => triggerDownload(video.videoUrl),
        },
        onToggleMute && { divider: true },
        onToggleMute && {
          label: isMuted ? "Unmute notifications" : "Mute notifications",
          icon: isMuted ? Bell : BellOff,
          disabled: busyMute,
          onSelect: () => onToggleMute(video),
        },
        canDelete && onDelete && { divider: true },
        canDelete && onDelete && {
          label: "Delete video",
          icon: Trash2,
          danger: true,
          onSelect: () => onDelete(video),
        },
      ],
    });
  };

  const handleCardClick = (event) => {
    if (!showDetailsLink) return;
    if (event.target.closest("a, button, video, input, select, textarea, label")) return;
    if (window.getSelection()?.toString()) return;
    navigate(`/content/${item.id}`);
  };

  const isNote = item.type === "note";
  const isVideo = item.type === "video";

  return (
    <>
      <GlassCard
        as="article"
        className={`content-card content-${item.type} reveal-card ${showDetailsLink ? "clickable" : ""}`}
        style={{ "--reveal-delay": `${revealDelay}ms` }}
        onClick={showDetailsLink ? handleCardClick : undefined}
        onContextMenu={
          isNote
            ? (event) => openNoteMenu(event, item)
            : isVideo
              ? (event) => openVideoMenu(event, item)
              : undefined
        }
      >
        <div className="content-card-header">
          <Avatar user={item.author} size={42} />
          <div className="content-author">
            <b>{item.author?.name || "Community member"}</b>
            <small><CalendarDays size={13} /> {fmtDate(item.createdAt)} · {item.author?.role || "member"}</small>
          </div>
          <span className={`content-label ${isVideo ? "video" : isNote ? "note" : item.postType}`}>
            {isVideo ? "Lesson video" : isNote ? "Lesson note" : item.postType}
          </span>
        </div>

        {isVideo ? (
          <div className="content-body">
            <h3>{item.title}</h3>
            {item.description && <p>{item.description}</p>}
            <video
              ref={videoRef}
              className="community-video"
              controls
              playsInline
              preload="metadata"
              poster={item.thumbnailUrl || undefined}
            >
              <source src={item.videoUrl} />
              Your browser does not support video playback.
            </video>
          </div>
        ) : isNote ? (
          <div className="content-body">
            <h3>{item.title}</h3>
            {item.description && <p>{item.description}</p>}
            <div className="content-note-file">
              <span className="content-note-file-icon" aria-hidden="true"><FileText size={22} /></span>
              <div className="content-note-file-copy">
                <b>PDF note</b>
                <small>Preview, download or open in a new tab</small>
              </div>
              <div className="content-note-actions">
                <button
                  type="button"
                  className="content-note-btn primary"
                  onClick={() => setPreviewNote(item)}
                >
                  <Eye size={15} /> Preview
                </button>
                <a
                  className="content-note-btn"
                  href={downloadUrl(item.fileUrl)}
                  aria-label={`Download ${item.title}`}
                >
                  <Download size={15} /> Download
                </a>
                <a
                  className="content-note-btn icon"
                  href={item.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${item.title} in a new tab`}
                  title="Open in new tab"
                >
                  <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="content-body">
            <RichText className="post-body">{item.body}</RichText>
          </div>
        )}

        <div className="content-card-actions">
          {showDetailsLink && <Link className="soft" to={`/content/${item.id}`}>Open details</Link>}
          {(isVideo || item.type === "post") && <CommentPill item={item} />}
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

      <PdfPreview note={previewNote} onClose={() => setPreviewNote(null)} />
      <ContextMenu menu={menu} onClose={closeMenu} />
    </>
  );
}
