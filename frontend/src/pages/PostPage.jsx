import { Link } from "react-router-dom";
import { ArrowLeft, Bell, BellOff, CalendarDays, CircleHelp, Link2, Megaphone, MessageCircle, MessageSquare, Trash2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "../context/ToastContext";
import Avatar from "../components/ui/Avatar";
import GlassCard from "../components/ui/GlassCard";
import RichText from "../components/ui/RichText";
import CommentSection from "../components/discussion/CommentSection";
import { fmtDate } from "../utils/validate";
import { timeAgo } from "../utils/time";
import "../styles/watch.css";

const isStaff = (role) => role === "teacher" || role === "admin";

const KINDS = {
  announcement: {
    label: "Announcement", icon: Megaphone, color: "sun", title: "Comments",
    placeholder: "Ask a question about this announcement…",
    emptyTitle: "No comments yet", emptyText: "Have a question? Ask it here so everyone can see the answer.",
  },
  doubt: {
    label: "Doubt", icon: CircleHelp, color: "lilac", title: "Answers & replies",
    placeholder: "Write an answer or a reply…",
    emptyTitle: "No answers yet", emptyText: "Know the answer? Help your classmate out — teachers are notified too.",
  },
  general: {
    label: "Post", icon: MessageSquare, color: "mint", title: "Comments",
    placeholder: "Write a comment…",
    emptyTitle: "No comments yet", emptyText: "Be the first to share your thoughts.",
  },
};

// A post (general / doubt / announcement) with its discussion underneath.
export default function PostPage({ content, user, isMuted, busyMute, onToggleMute, onDelete }) {
  const toast = useToast();
  const [counts, setCounts] = useState({});
  const kind = KINDS[content.postType] ?? KINDS.general;
  const Icon = kind.icon;
  const count = counts[content.id] ?? content.commentCount ?? 0;
  const canDelete = user && (user.role === "admin" || user.id === content.author?.id);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.ok("Link copied");
    } catch {
      toast.err("Couldn't copy the link");
    }
  };

  return (
    <div className="pp" style={{ "--pt": `var(--${kind.color})` }}>
      <Link to={`/communities/${content.communityId}`} className="wt-back"><ArrowLeft size={16} /> Back to community</Link>

      <GlassCard as="article" className="pp-card">
        <div className="pp-ribbon">
          <span className="pp-kind"><Icon size={16} /> {kind.label}</span>
          {content.postType === "doubt" && <span className="pp-state">{count > 0 ? "Answered in the thread" : "Waiting for an answer"}</span>}
        </div>

        <header className="pp-head">
          <Avatar user={content.author} size={54} />
          <div>
            <b>{content.author?.name || "Community member"}</b>
            <small>
              {isStaff(content.author?.role) && <span className="cm-badge teacher">Teacher</span>}
              <CalendarDays size={13} /> {fmtDate(content.createdAt)} · {timeAgo(content.createdAt)}
            </small>
          </div>
        </header>

        <div className="pp-body"><RichText>{content.body}</RichText></div>

        <footer className="pp-foot">
          <a href="#discussion" className="pp-stat"><MessageCircle size={16} /> {count} {count === 1 ? "comment" : "comments"}</a>
          <div className="pp-tools">
            {onToggleMute && (
              <button type="button" className={`wt-btn ${isMuted ? "on" : ""}`} onClick={onToggleMute} disabled={busyMute} aria-pressed={isMuted}>
                {isMuted ? <BellOff size={16} /> : <Bell size={16} />} {isMuted ? "Muted" : "Mute"}
              </button>
            )}
            <button type="button" className="wt-btn" onClick={copyLink}><Link2 size={16} /> Share</button>
            {canDelete && onDelete && <button type="button" className="wt-btn danger" onClick={onDelete}><Trash2 size={16} /> Delete</button>}
          </div>
        </footer>
      </GlassCard>

      <GlassCard className="pp-discuss" id="discussion">
        <CommentSection
          contentId={content.id}
          currentUser={user}
          canModerate={isStaff(user?.role)}
          authorId={content.author?.id}
          count={count}
          onCountChange={(d) => setCounts((c) => ({ ...c, [content.id]: Math.max(0, (c[content.id] ?? content.commentCount ?? 0) + d) }))}
          title={kind.title}
          placeholder={kind.placeholder}
          emptyTitle={kind.emptyTitle}
          emptyText={kind.emptyText}
        />
      </GlassCard>
    </div>
  );
}
