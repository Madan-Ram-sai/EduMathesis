import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft, Bell, BellOff, ChevronDown, ChevronLeft, ChevronRight, Download, FileText, Link2, MessagesSquare,
  Pause, PictureInPicture2, Play, Trash2, Volume2, VolumeX,
} from "lucide-react";
import { getLesson, listCommunityVideos } from "../api/lessons";
import { msg } from "../api/http";
import { useToast } from "../context/ToastContext";
import { useContextMenu } from "../hooks/useContextMenu";
import { triggerDownload } from "../utils/media";
import Avatar from "../components/ui/Avatar";
import ContextMenu from "../components/ui/ContextMenu";
import Linkify from "../components/discussion/Linkify";
import CommentSection from "../components/discussion/CommentSection";
import VideoPlayer from "../components/watch/VideoPlayer";
import Playlist from "../components/watch/Playlist";
import NotesPanel from "../components/watch/NotesPanel";
import { cachedLesson, rememberLesson } from "../utils/watchCache";
import { fmtDate } from "../utils/validate";
import { timeAgo } from "../utils/time";
import "../styles/watch.css";

const isStaff = (role) => role === "teacher" || role === "admin";

// YouTube-style page: video, details, Comments | Notes tabs, and the lesson playlist on the right.
export default function VideoWatch({ content, user, isMuted, busyMute, onToggleMute, onDelete }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const videoRef = useRef(null);
  const tabsRef = useRef(null);
  const [side, setSide] = useState(() => {
    const lesson = content.lessonId ? cachedLesson(content.communityId, content.lessonId) : null;
    return lesson
      ? { status: "ready", lesson, videos: lesson.resources.filter((r) => r.type === "video"), error: "" }
      : { status: "loading", lesson: null, videos: [], error: "" };
  });
  const [counts, setCounts] = useState({});
  const [moreText, setMoreText] = useState(false);
  const { menu, openMenu, closeMenu } = useContextMenu();
  const { communityId, lessonId } = content;

  const tab = params.get("tab") === "notes" ? "notes" : "comments";
  const setTab = (next, scroll = false) => {
    setParams((p) => {
      const q = new URLSearchParams(p);
      next === "notes" ? q.set("tab", "notes") : q.delete("tab");
      return q;
    }, { replace: true });
    if (scroll) tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // lesson playlist (or "more videos" when the video isn't inside a lesson); refetched only when the lesson changes
  useEffect(() => {
    let live = true;
    // refresh in the background; a cached lesson stays on screen meanwhile
    const request = lessonId
      ? getLesson(communityId, lessonId).then((lesson) => {
          rememberLesson(communityId, lesson);
          return { lesson, videos: lesson.resources.filter((r) => r.type === "video") };
        })
      : listCommunityVideos(communityId).then((page) => ({ lesson: null, videos: page.items }));
    request
      .then((data) => live && setSide({ status: "ready", error: "", ...data }))
      .catch((e) => live && setSide((s) => (s.status === "ready" ? s : { status: "error", lesson: null, videos: [], error: msg(e) })));
    return () => {
      live = false;
    };
  }, [communityId, lessonId]);

  const { lesson, videos } = side;
  const notes = lesson
    ? lesson.resources.filter((r) => r.type === "note" && r.videoId === content.id)
    : [];
  const index = videos.findIndex((v) => v.id === content.id);
  const prev = index > 0 ? videos[index - 1] : null;
  const next = index >= 0 ? videos[index + 1] ?? null : null;

  const commentCount = counts[content.id] ?? content.commentCount ?? 0;
  const changeCount = useCallback(
    (delta) => setCounts((c) => ({ ...c, [content.id]: Math.max(0, (c[content.id] ?? content.commentCount ?? 0) + delta) })),
    [content.id, content.commentCount],
  );

  const seek = (seconds) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = seconds;
    video.play().catch(() => {});
    video.closest(".wt-player")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const goNext = useCallback(() => next && navigate(`/content/${next.id}?autoplay=1`), [next, navigate]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + `/content/${content.id}`);
      toast.ok("Link copied");
    } catch {
      toast.err("Couldn't copy the link");
    }
  };

  const canDelete = user && (user.role === "admin" || user.id === content.author?.id);
  const backTo = lessonId ? `/communities/${communityId}?tab=lessons&lesson=${lessonId}` : `/communities/${communityId}`;
  const description = content.description?.trim();
  const longDescription = !!description && (description.length > 220 || description.split("\n").length > 3);
  const autoPlay = params.get("autoplay") === "1";

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      toast.err("Picture-in-picture isn't available right now");
    }
  };

  const openVideoMenu = (event) => {
    const video = videoRef.current;
    const paused = video ? video.paused : true;
    const muted = video ? video.muted : false;
    const inPip = !!video && document.pictureInPictureElement === video;
    const pipAvailable =
      typeof document !== "undefined" &&
      document.pictureInPictureEnabled &&
      typeof video?.requestPictureInPicture === "function";

    openMenu(event, {
      title: content.title,
      actions: [
        {
          label: paused ? "Play" : "Pause",
          icon: paused ? Play : Pause,
          onSelect: () => {
            if (!video) return;
            if (paused) video.play().catch(() => {});
            else video.pause();
          },
        },
        {
          label: muted ? "Unmute sound" : "Mute sound",
          icon: muted ? Volume2 : VolumeX,
          onSelect: () => {
            if (video) video.muted = !video.muted;
          },
        },
        pipAvailable && {
          label: inPip ? "Exit picture-in-picture" : "Picture-in-picture",
          icon: PictureInPicture2,
          onSelect: togglePip,
        },
        { divider: true },
        { label: "Copy video link", icon: Link2, onSelect: copyLink },
        content.videoUrl && {
          label: "Download video",
          icon: Download,
          onSelect: () => triggerDownload(content.videoUrl),
        },
        onToggleMute && { divider: true },
        onToggleMute && {
          label: isMuted ? "Unmute notifications" : "Mute notifications",
          icon: isMuted ? Bell : BellOff,
          disabled: busyMute,
          onSelect: onToggleMute,
        },
        canDelete && onDelete && { divider: true },
        canDelete && onDelete && {
          label: "Delete video",
          icon: Trash2,
          danger: true,
          onSelect: onDelete,
        },
      ],
    });
  };

  return (
    <div className="wt">
      <Link to={backTo} className="wt-back">
        <ArrowLeft size={16} /> {lessonId ? `Back to ${lesson?.title ?? "lesson"}` : "Back to community"}
      </Link>

      <div className="wt-grid">
        <div className="wt-main">
          <VideoPlayer
            key={content.id}
            src={content.videoUrl}
            poster={content.thumbnailUrl}
            videoRef={videoRef}
            next={next}
            onPlayNext={goNext}
            autoPlay={autoPlay}
            onContextMenu={openVideoMenu}
          />

          <header className="wt-head">
            {lesson && <span className="wt-chip"><b>Lesson {lesson.position}</b> · {lesson.title}</span>}
            <h1>{content.title}</h1>
            <div className="wt-meta">
              <Avatar user={content.author} size={46} />
              <div className="wt-by">
                <b>{content.author?.name}</b>
                <small>
                  {isStaff(content.author?.role) ? "Teacher" : "Member"} · {fmtDate(content.createdAt)} · {timeAgo(content.createdAt)}
                </small>
              </div>
              <div className="wt-actions">
                {(prev || next) && (
                  <span className="wt-pn">
                    <button type="button" disabled={!prev} onClick={() => navigate(`/content/${prev.id}`)} title={prev ? `Previous: ${prev.title}` : "No previous video"} aria-label="Previous video"><ChevronLeft size={18} /></button>
                    <button type="button" disabled={!next} onClick={() => navigate(`/content/${next.id}`)} title={next ? `Next: ${next.title}` : "No next video"} aria-label="Next video"><ChevronRight size={18} /></button>
                  </span>
                )}
                {onToggleMute && (
                  <button type="button" className={`wt-btn ${isMuted ? "on" : ""}`} onClick={onToggleMute} disabled={busyMute} aria-pressed={isMuted}>
                    {isMuted ? <BellOff size={16} /> : <Bell size={16} />} {isMuted ? "Muted" : "Mute"}
                  </button>
                )}
                <button type="button" className="wt-btn" onClick={copyLink}><Link2 size={16} /> Share</button>
                {canDelete && onDelete && (
                  <button type="button" className="wt-btn danger" onClick={onDelete}><Trash2 size={16} /> Delete</button>
                )}
              </div>
            </div>
          </header>

          {description && (
            <section className={`wt-desc ${moreText ? "open" : ""}`}>
              <p className={longDescription && !moreText ? "clamp" : ""}><Linkify text={description} onSeek={seek} /></p>
              {longDescription && (
                <button type="button" onClick={() => setMoreText((v) => !v)}>
                  {moreText ? "Show less" : "Show more"} <ChevronDown size={15} />
                </button>
              )}
            </section>
          )}

          <div className="wt-tabs" role="tablist" aria-label="Comments and notes" ref={tabsRef}>
            {[
              { key: "comments", label: "Comments", icon: MessagesSquare, n: commentCount },
              { key: "notes", label: "Notes", icon: FileText, n: side.status === "ready" ? notes.length : null },
            ].map(({ key, label, icon: Icon, n }) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "on" : ""} onClick={() => setTab(key)}>
                {tab === key && <motion.span layoutId="wt-tab-pill" className="wt-tab-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <Icon size={17} /> {label}
                {n !== null && <em>{n}</em>}
              </button>
            ))}
          </div>

          <div className="glass wt-panel" role="tabpanel" hidden={tab !== "comments"}>
            <CommentSection
              key={content.id}
              contentId={content.id}
              currentUser={user}
              canModerate={isStaff(user?.role)}
              authorId={content.author?.id}
              count={commentCount}
              onCountChange={changeCount}
              onSeek={seek}
              placeholder="Add a comment or ask a doubt…  (type 1:30 to link a moment)"
              emptyText="Ask a doubt or share what you learned — your teacher and classmates will see it."
            />
          </div>
          <div className="glass wt-panel" role="tabpanel" hidden={tab !== "notes"}>
            <NotesPanel
              notes={notes}
              lessonTitle={lesson?.title}
              loading={side.status === "loading"}
              hasLesson={!!lessonId}
              isTeacher={isStaff(user?.role)}
            />
          </div>
        </div>

        <aside className="wt-side">
          <Playlist
            heading={lesson ? "In this lesson" : "More videos"}
            title={lesson ? lesson.title : "From this community"}
            number={lesson?.position}
            items={videos}
            activeId={content.id}
            loading={side.status === "loading"}
            error={side.error}
            notesCount={notes.length}
            onShowNotes={lesson ? () => setTab("notes", true) : undefined}
          />
        </aside>
      </div>

      <ContextMenu menu={menu} onClose={closeMenu} />
    </div>
  );
}
