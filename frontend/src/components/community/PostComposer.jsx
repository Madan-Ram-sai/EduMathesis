import { useState } from "react";
import { Bell, Eye, LoaderCircle, Send } from "lucide-react";
import { createCommunityPost } from "../../api/content";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import { fmtDate } from "../../utils/validate";
import Alert from "../ui/Alert";
import Avatar from "../ui/Avatar";
import GlassCard from "../ui/GlassCard";
import RichEditor from "../ui/RichEditor";
import RichText from "../ui/RichText";
import celebrate from "./celebrate";

const MAX = 5000;

// Post, doubt and announcement share this composer (mode.key is the post type).
export default function PostComposer({ community, user, mode, body, setBody, onPublished }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const Icon = mode.icon;
  const others = Math.max(0, (community.memberCount ?? 1) - 1);
  const canPost = !busy && body.trim().length > 0 && body.length <= MAX;

  const publish = async () => {
    if (!canPost) return;
    setBusy(true);
    setError("");
    try {
      await createCommunityPost(community.id, { type: mode.key, content: body.trim() });
      toast.ok(mode.key === "doubt" ? "Doubt posted" : mode.key === "announcement" ? "Announcement sent" : "Post shared");
      setBody("");
      celebrate();
      onPublished(mode.key);
    } catch (e) {
      setError(msg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cs-grid">
      <div className="glass cs-card cs-post">
        <div className="cs-compose-head">
          <Avatar user={user} size={46} />
          <div className="cs-compose-who">
            <b>{user.name}</b>
            <small>
              Posting to <span className="cs-chip">{community.name}</span>
            </small>
          </div>
          <span className="cs-mode-chip">
            <Icon size={14} /> {mode.label}
          </span>
        </div>

        <RichEditor value={body} onChange={setBody} maxLength={MAX} disabled={busy} minHeight={170} placeholder={mode.placeholder} />

        <p className="cs-tip">{mode.tip}</p>
        {error && <Alert>{error}</Alert>}

        <div className="cs-actions">
          <span className="cs-notify">
            <Bell size={15} />
            {mode.notify ? `Notifies ${others} member${others === 1 ? "" : "s"}` : "Shows up in the community feed"}
          </span>
          <button type="button" className="cs-publish" onClick={publish} disabled={!canPost}>
            {busy ? <LoaderCircle size={17} className="cs-spin" /> : <Send size={17} />}
            {busy ? "Sharing…" : mode.key === "announcement" ? "Send announcement" : mode.key === "doubt" ? "Post doubt" : "Share post"}
          </button>
        </div>
      </div>

      <aside className="cs-preview" aria-label="Live preview">
        <span className="cs-preview-title">
          <Eye size={15} /> Live preview
        </span>
        <GlassCard as="article" className="content-card content-post">
          <div className="content-card-header">
            <Avatar user={user} size={42} />
            <div className="content-author">
              <b>{user.name}</b>
              <small>{fmtDate(new Date().toISOString())} · {user.role}</small>
            </div>
            <span className={`content-label ${mode.key}`}>{mode.key}</span>
          </div>
          <div className="content-body">
            {body.trim() ? (
              <RichText className="post-body">{body}</RichText>
            ) : (
              <p className="cs-preview-empty">Your post will look like this in the feed. Start typing to see it here.</p>
            )}
          </div>
        </GlassCard>
      </aside>
    </div>
  );
}
