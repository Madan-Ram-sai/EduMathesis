import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, CornerDownRight, GraduationCap, Pencil, PenLine, Trash2 } from "lucide-react";
import Avatar from "../ui/Avatar";
import { fullDateTime, timeAgo } from "../../utils/time";
import CommentComposer from "./CommentComposer";
import Linkify from "./Linkify";

const isStaff = (role) => role === "teacher" || role === "admin";
const LONG = 320;

// One comment. Top-level comments own their replies (one level deep).
export default function CommentItem({ comment, isReply = false, currentUser, canModerate, authorId, onSeek, actions }) {
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { author } = comment;
  const mine = currentUser?.id === comment.userId;
  const replies = comment.replies ?? [];
  const long = comment.body.length > LONG;
  const firstName = (author?.name || "").split(" ")[0];

  const submitReply = async (text) => {
    await actions.add(comment, text);
    setReplying(false);
    setOpen(true);
  };

  return (
    <motion.li
      className={`cm-item ${isReply ? "is-reply" : ""} ${isStaff(author?.role) ? "staff" : ""}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginTop: 0 }}
      transition={{ duration: 0.22 }}
    >
      <span className="cm-avatar"><Avatar user={author} size={isReply ? 32 : 42} /></span>
      <div className="cm-body">
        <div className="cm-head">
          <b>{author?.name || "Member"}</b>
          {isStaff(author?.role) && <span className="cm-badge teacher"><GraduationCap size={12} /> Teacher</span>}
          {comment.userId === authorId && !isStaff(author?.role) && <span className="cm-badge owner"><PenLine size={12} /> Author</span>}
          <time dateTime={comment.createdAt} title={fullDateTime(comment.createdAt)}>{timeAgo(comment.createdAt)}</time>
          {comment.editedAt && <em title={fullDateTime(comment.editedAt)}>edited</em>}
        </div>

        {editing ? (
          <CommentComposer
            user={currentUser}
            showAvatar={false}
            compact
            autoFocus
            initialValue={comment.body}
            submitLabel="Save"
            onSubmit={async (text) => {
              await actions.edit(comment, text);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <p className={`cm-text ${long && !expanded ? "clamp" : ""}`}><Linkify text={comment.body} onSeek={onSeek} /></p>
            {long && (
              <button type="button" className="cm-more" onClick={() => setExpanded((v) => !v)}>
                {expanded ? "Show less" : "Read more"}
              </button>
            )}
            <div className="cm-actions">
              <button type="button" onClick={() => setReplying((v) => !v)}><CornerDownRight size={14} /> Reply</button>
              {mine && <button type="button" onClick={() => setEditing(true)}><Pencil size={13} /> Edit</button>}
              {(mine || canModerate) && (
                <button type="button" className="danger" onClick={() => actions.askDelete(comment)}><Trash2 size={13} /> Delete</button>
              )}
            </div>
          </>
        )}

        {replying && (
          <div className="cm-reply-box">
            <CommentComposer
              user={currentUser}
              compact
              autoFocus
              initialValue={isReply && firstName ? `@${firstName} ` : ""}
              placeholder={`Reply to ${author?.name || "this comment"}…`}
              submitLabel="Reply"
              onSubmit={submitReply}
              onCancel={() => setReplying(false)}
            />
          </div>
        )}

        {!isReply && replies.length > 0 && (
          <>
            <button type="button" className={`cm-toggle ${open ? "open" : ""}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
              <ChevronDown size={16} />
              {open ? "Hide" : "View"} {replies.length} {replies.length === 1 ? "reply" : "replies"}
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.ul
                  className="cm-replies"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {replies.map((reply) => (
                    <CommentItem
                      key={reply.id}
                      comment={reply}
                      isReply
                      currentUser={currentUser}
                      canModerate={canModerate}
                      authorId={authorId}
                      onSeek={onSeek}
                      actions={actions}
                    />
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </motion.li>
  );
}
