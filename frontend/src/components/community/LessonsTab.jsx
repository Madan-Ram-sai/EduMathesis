import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Clapperboard,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { listCommunityLessons } from "../../api/content";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import { useContextMenu } from "../../hooks/useContextMenu";
import { copyToClipboard } from "../../utils/clipboard";
import { triggerDownload } from "../../utils/media";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ContextMenu from "../ui/ContextMenu";
import GlassCard from "../ui/GlassCard";
import ContentCard from "./ContentCard";

function LessonVideoRow({ item, currentUser, onDelete, onContextMenu }) {
  const description = item.description?.trim();
  const canDelete = currentUser && (currentUser.role === "admin" || currentUser.id === item.author?.id);
  return (
    <div className="lesson-video-row" onContextMenu={onContextMenu}>
      <Link className="lesson-video-main" to={`/content/${item.id}`}>
        <span className="lesson-video-thumb">
          <video
            src={item.videoUrl}
            poster={item.thumbnailUrl || undefined}
            muted
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
          <span className="lesson-video-play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>
        </span>
        <span className="lesson-video-copy">
          <b>{item.title}</b>
          {description ? <small>{description}</small> : <small>Open this lesson video</small>}
          <span className="lesson-video-open">Watch video <ArrowLeft size={14} /></span>
        </span>
      </Link>
      {canDelete && onDelete && (
        <button
          type="button"
          className="lesson-video-delete"
          onClick={() => onDelete(item)}
          aria-label={`Delete ${item.title}`}
          title="Delete video"
        >
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );
}

export default function LessonsTab({
  communityId,
  currentUser,
  isTeacher,
  refreshKey,
  mutedContentIds,
  mutingContentId,
  onToggleMute,
  onDelete,
  onCreate,
  lessonId,
  resourceType,
  deletedContentId,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { menu, openMenu, closeMenu } = useContextMenu();
  const [state, setState] = useState({ key: "", lessons: null, error: "" });
  const key = JSON.stringify([communityId, refreshKey]);

  useEffect(() => {
    let active = true;
    listCommunityLessons(communityId)
      .then((lessons) => active && setState({ key, lessons, error: "" }))
      .catch((error) => active && setState({ key, lessons: null, error: msg(error) }));
    return () => {
      active = false;
    };
  }, [communityId, key]);

  const current = state.key === key ? state : null;
  const lessons = current?.lessons ?? null;
  const error = current?.error || "";
  const visibleLessons = lessons?.map((lesson) => ({
    ...lesson,
    resources: lesson.resources.filter((item) => item.id !== deletedContentId),
  })) ?? null;
  const selected = visibleLessons?.find((lesson) => lesson.id === lessonId) ?? null;
  const activeResourceType = resourceType === "note" ? "note" : "video";
  const openLesson = (id) => navigate(`/communities/${communityId}?tab=lessons&lesson=${id}`);
  const openResourceType = (type) =>
    navigate(`/communities/${communityId}?tab=lessons&lesson=${lessonId}&resource=${type}`);

  const openVideoMenu = (event, item) => {
    const canDelete = currentUser && (currentUser.role === "admin" || currentUser.id === item.author?.id);
    const link = `${window.location.origin}/content/${item.id}`;
    openMenu(event, {
      title: item.title,
      actions: [
        { label: "Watch video", icon: Play, onSelect: () => navigate(`/content/${item.id}`) },
        {
          label: "Open in new tab",
          icon: ExternalLink,
          onSelect: () => window.open(link, "_blank", "noopener,noreferrer"),
        },
        {
          label: "Copy video link",
          icon: Link2,
          onSelect: async () => {
            try {
              await copyToClipboard(link);
              toast.ok("Video link copied");
            } catch {
              toast.err("Couldn't copy the link");
            }
          },
        },
        item.videoUrl && {
          label: "Download video",
          icon: Download,
          onSelect: () => triggerDownload(item.videoUrl),
        },
        canDelete && onDelete && { divider: true },
        canDelete && onDelete && {
          label: "Delete video",
          icon: Trash2,
          danger: true,
          onSelect: () => onDelete(item),
        },
      ],
    });
  };

  const renderItems = (items, emptyIcon, emptyTitle, emptyText) => {
    if (items === null) return <div className="skel lesson-resource-skel" />;
    if (!items.length) {
      return (
        <GlassCard className="empty lesson-resource-empty">
          {emptyIcon}
          <h3>{emptyTitle}</h3>
          <p>{emptyText}</p>
        </GlassCard>
      );
    }
    return (
      <div className="content-list lesson-resource-list">
        {items.map((item) =>
          item.type === "video" ? (
            <LessonVideoRow
              key={item.id}
              item={item}
              currentUser={currentUser}
              onDelete={onDelete}
              onContextMenu={(event) => openVideoMenu(event, item)}
            />
          ) : (
            <ContentCard
              key={item.id}
              item={item}
              currentUser={currentUser}
              onDelete={onDelete}
              isMuted={mutedContentIds.has(item.id)}
              busyMute={mutingContentId === item.id}
              onToggleMute={onToggleMute}
            />
          ),
        )}
      </div>
    );
  };

  if (selected) {
    const resources = selected.resources.filter((item) => item.type === activeResourceType);
    return (
      <>
      <section className="community-lessons lesson-detail">
        <button type="button" className="lesson-back" onClick={() => navigate(`/communities/${communityId}?tab=lessons`)}>
          <ArrowLeft size={16} /> All lessons
        </button>
        <div className="lesson-detail-head">
          <span className="lesson-number">{selected.position}</span>
          <div>
            <h2>{selected.title}</h2>
          </div>
        </div>
        <div className="lesson-resource-tabs" role="tablist" aria-label="Lesson resources">
          <button type="button" role="tab" aria-selected={activeResourceType === "video"} className={activeResourceType === "video" ? "on" : ""} onClick={() => openResourceType("video")}><Clapperboard size={16} /> Videos</button>
          <button type="button" role="tab" aria-selected={activeResourceType === "note"} className={activeResourceType === "note" ? "on" : ""} onClick={() => openResourceType("note")}><FileText size={16} /> PDF notes</button>
        </div>
        {renderItems(
          resources,
          activeResourceType === "video" ? <Clapperboard size={34} /> : <FileText size={34} />,
          `No ${activeResourceType === "video" ? "videos" : "PDF notes"} yet`,
          isTeacher ? "Add a resource from Create." : "Your teacher has not added this resource yet.",
        )}
      </section>
      <ContextMenu menu={menu} onClose={closeMenu} />
      </>
    );
  }

  return (
    <section className="community-lessons">
      <div className="community-feed-heading">
        <div>
          <h2><BookOpen size={21} /> Lessons</h2>
          <p className="assignments-sub">Choose a lesson to view its videos and PDF notes in order.</p>
        </div>
        {isTeacher && (
          <Button type="button" className="sm" variant="primary" onClick={onCreate} icon={<Plus size={16} />}>
            Add lesson resource
          </Button>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      {visibleLessons === null ? (
        <div className="skel lesson-resource-skel" />
      ) : visibleLessons.length ? (
        <div className="lesson-card-grid">
          {visibleLessons.map((lesson) => (
            <button key={lesson.id} type="button" className="lesson-card" onClick={() => openLesson(lesson.id)}>
              <span className="lesson-number">{lesson.position}</span>
              <span className="lesson-card-copy">
                <b>{lesson.title}</b>
                <small>Open lesson resources</small>
              </span>
              <span className="lesson-card-count">{lesson.resources.length} resource{lesson.resources.length === 1 ? "" : "s"}</span>
            </button>
          ))}
        </div>
      ) : (
        <GlassCard className="empty lesson-resource-empty">
          <BookOpen size={34} />
          <h3>No lessons yet</h3>
          <p>{isTeacher ? "Create your first lesson from Create." : "Your teacher has not created a lesson yet."}</p>
        </GlassCard>
      )}
    </section>
  );
}
