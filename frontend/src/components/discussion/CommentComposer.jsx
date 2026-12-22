import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Send } from "lucide-react";
import Avatar from "../ui/Avatar";

const MAX = 2000;

// Compact one-line box that grows when focused. Ctrl/Cmd + Enter sends.
export default function CommentComposer({
  user,
  placeholder = "Add a comment…",
  submitLabel = "Comment",
  initialValue = "",
  autoFocus = false,
  compact = false,
  showAvatar = true,
  onSubmit,
  onCancel,
}) {
  const [text, setText] = useState(initialValue);
  const [open, setOpen] = useState(autoFocus || !!initialValue);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [text, open]);

  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
      ref.current.setSelectionRange(ref.current.value.length, ref.current.value.length);
    }
  }, [autoFocus]);

  const clean = text.trim();
  const canSend = !busy && clean.length > 0 && text.length <= MAX;

  const reset = () => {
    setText("");
    setOpen(false);
  };
  const cancel = () => {
    reset();
    onCancel?.();
  };
  const send = async () => {
    if (!canSend) return;
    setBusy(true);
    try {
      await onSubmit(clean);
      reset();
    } catch {
      /* the parent already showed the error; keep the text so nothing is lost */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`cm-composer ${open ? "open" : ""} ${compact ? "compact" : ""}`}>
      {showAvatar && <Avatar user={user} size={compact ? 30 : 40} />}
      <div className="cm-composer-main">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          disabled={busy}
          placeholder={placeholder}
          aria-label={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              send();
            }
            if (e.key === "Escape" && (onCancel || !clean)) cancel();
          }}
        />
        {open && (
          <div className="cm-composer-bar">
            <small className={text.length > MAX - 100 ? "warn" : ""}>
              {text.length > MAX - 300 ? `${text.length}/${MAX}` : "Ctrl + Enter to send"}
            </small>
            <div>
              <button type="button" className="cm-btn ghost" onClick={cancel} disabled={busy}>Cancel</button>
              <button type="button" className="cm-btn primary" onClick={send} disabled={!canSend}>
                {busy ? <LoaderCircle size={15} className="cm-spin" /> : <Send size={15} />}
                {submitLabel}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
