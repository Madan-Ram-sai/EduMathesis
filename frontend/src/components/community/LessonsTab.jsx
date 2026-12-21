import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Clapperboard, FileText, Plus } from "lucide-react";
import { listCommunityLessons } from "../../api/content";
import { msg } from "../../api/http";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import GlassCard from "../ui/GlassCard";
import ContentCard from "./ContentCard";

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
}) {
  const [state, setState] = useState({ key: "", lessons: null, error: "" });
  const [selectedId, setSelectedId] = useState("");
  const [resourceType, setResourceType] = useState("video");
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
  const selected = lessons?.find((lesson) => lesson.id === selectedId) ?? null;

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
        {items.map((item) => (
          <ContentCard
            key={item.id}
            item={item}
            currentUser={currentUser}
            onDelete={onDelete}
            isMuted={mutedContentIds.has(item.id)}
            busyMute={mutingContentId === item.id}
            onToggleMute={onToggleMute}
          />
        ))}
      </div>
    );
  };

  if (selected) {
    const resources = selected.resources.filter((item) => item.type === resourceType);
    return (
      <section className="community-lessons lesson-detail">
        <button type="button" className="lesson-back" onClick={() => setSelectedId("")}>
          <ArrowLeft size={16} /> All lessons
        </button>
        <div className="lesson-detail-head">
          <span className="lesson-number">{selected.position}</span>
          <div>
            <h2>{selected.title}</h2>
          </div>
        </div>
        <div className="lesson-resource-tabs" role="tablist" aria-label="Lesson resources">
          <button type="button" role="tab" aria-selected={resourceType === "video"} className={resourceType === "video" ? "on" : ""} onClick={() => setResourceType("video")}><Clapperboard size={16} /> Videos</button>
          <button type="button" role="tab" aria-selected={resourceType === "note"} className={resourceType === "note" ? "on" : ""} onClick={() => setResourceType("note")}><FileText size={16} /> PDF notes</button>
        </div>
        {renderItems(
          resources,
          resourceType === "video" ? <Clapperboard size={34} /> : <FileText size={34} />,
          `No ${resourceType === "video" ? "videos" : "PDF notes"} yet`,
          isTeacher ? "Add a resource from Create." : "Your teacher has not added this resource yet.",
        )}
      </section>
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

      {lessons === null ? (
        <div className="skel lesson-resource-skel" />
      ) : lessons.length ? (
        <div className="lesson-card-grid">
          {lessons.map((lesson) => (
            <button key={lesson.id} type="button" className="lesson-card" onClick={() => setSelectedId(lesson.id)}>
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
