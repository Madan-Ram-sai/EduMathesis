import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { LoaderCircle, MessageCircle, MessagesSquare, RefreshCw } from "lucide-react";
import { addComment, deleteComment, editComment, listComments } from "../../api/comments";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import Alert from "../ui/Alert";
import ConfirmDialog from "../ui/ConfirmDialog";
import CommentComposer from "./CommentComposer";
import CommentItem from "./CommentItem";
import "../../styles/watch.css";

const PAGE = 15;

// Comments for any content item (video, post, ...). Threads are one level deep.
// onCountChange(delta) lets the page keep its "Comments (n)" counter in sync.
export default function CommentSection({
  contentId,
  currentUser,
  canModerate = false,
  authorId,
  count = 0,
  onCountChange,
  onSeek,
  title = "Comments",
  placeholder = "Add a comment…",
  emptyTitle = "No comments yet",
  emptyText = "Be the first to start the conversation.",
}) {
  const toast = useToast();
  const [state, setState] = useState({ status: "loading", items: [], cursor: null, error: "" });
  const [loadingMore, setLoadingMore] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      const page = await listComments(contentId, { limit: PAGE });
      setState({ status: "ready", items: page.items, cursor: page.nextCursor, error: "" });
    } catch (e) {
      setState({ status: "error", items: [], cursor: null, error: msg(e) });
    }
  }, [contentId]);

  useEffect(() => {
    let active = true;
    listComments(contentId, { limit: PAGE })
      .then((page) => {
        if (active) setState({ status: "ready", items: page.items, cursor: page.nextCursor, error: "" });
      })
      .catch((e) => {
        if (active) setState({ status: "error", items: [], cursor: null, error: msg(e) });
      });
    return () => {
      active = false;
    };
  }, [contentId]);

  const loadMore = async () => {
    if (!state.cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listComments(contentId, { limit: PAGE, cursor: state.cursor });
      setState((s) => {
        const seen = new Set(s.items.map((c) => c.id));
        return { ...s, items: [...s.items, ...page.items.filter((c) => !seen.has(c.id))], cursor: page.nextCursor };
      });
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const actions = {
    // parent = the comment being replied to (any comment in a thread), or null for a new thread
    add: async (parent, text) => {
      try {
        const created = await addComment(contentId, { content: text, ...(parent ? { parentId: parent.id } : {}) });
        setState((s) => ({
          ...s,
          items: parent
            ? s.items.map((t) => (t.id === created.parentCommentId ? { ...t, replies: [...(t.replies ?? []), created] } : t))
            : [{ ...created, replies: [] }, ...s.items],
        }));
        onCountChange?.(1);
        return created;
      } catch (e) {
        toast.err(msg(e));
        throw e;
      }
    },
    edit: async (comment, text) => {
      try {
        const updated = await editComment(comment.id, { content: text });
        setState((s) => ({
          ...s,
          items: s.items.map((t) =>
            t.id === comment.id
              ? { ...t, ...updated }
              : { ...t, replies: (t.replies ?? []).map((r) => (r.id === comment.id ? { ...r, ...updated } : r)) },
          ),
        }));
      } catch (e) {
        toast.err(msg(e));
        throw e;
      }
    },
    askDelete: setToDelete,
  };

  const confirmDelete = async () => {
    const comment = toDelete;
    setDeleting(true);
    try {
      const { deletedComments = 1 } = await deleteComment(comment.id);
      setState((s) => ({
        ...s,
        items: s.items
          .filter((t) => t.id !== comment.id)
          .map((t) => ({ ...t, replies: (t.replies ?? []).filter((r) => r.id !== comment.id) })),
      }));
      onCountChange?.(-deletedComments);
      toast.ok("Comment deleted");
      setToDelete(null);
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setDeleting(false);
    }
  };

  const replyCount = toDelete?.replies?.length ?? 0;

  return (
    <section className="cm" aria-label={title}>
      <div className="cm-top">
        <h2><MessagesSquare size={19} /> {title}</h2>
        <span className="cm-count">{count}</span>
        <small>Newest first</small>
      </div>

      <CommentComposer user={currentUser} placeholder={placeholder} onSubmit={(text) => actions.add(null, text)} />

      {state.status === "loading" && (
        <ul className="cm-list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="cm-skel">
              <span />
              <div><i /><i /><i /></div>
            </li>
          ))}
        </ul>
      )}

      {state.status === "error" && (
        <div className="cm-error">
          <Alert>{state.error}</Alert>
          <button type="button" className="cm-btn ghost" onClick={load}><RefreshCw size={15} /> Try again</button>
        </div>
      )}

      {state.status === "ready" && !state.items.length && (
        <div className="cm-empty">
          <span><MessageCircle size={30} /></span>
          <h3>{emptyTitle}</h3>
          <p>{emptyText}</p>
        </div>
      )}

      {state.status === "ready" && state.items.length > 0 && (
        <ul className="cm-list">
          <AnimatePresence initial={false}>
            {state.items.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                currentUser={currentUser}
                canModerate={canModerate}
                authorId={authorId}
                onSeek={onSeek}
                actions={actions}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}

      {state.cursor && (
        <button type="button" className="cm-loadmore" onClick={loadMore} disabled={loadingMore}>
          {loadingMore && <LoaderCircle size={16} className="cm-spin" />} Show more comments
        </button>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this comment?"
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      >
        {replyCount > 0
          ? `This also deletes its ${replyCount} ${replyCount === 1 ? "reply" : "replies"}. This can't be undone.`
          : "This can't be undone."}
      </ConfirmDialog>
    </section>
  );
}
