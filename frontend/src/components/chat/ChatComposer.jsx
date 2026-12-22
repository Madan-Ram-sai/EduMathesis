import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SendHorizontal, SmilePlus } from "lucide-react";
import { sendMessage } from "../../api/chats";
import { msg } from "../../api/http";
import { useChat } from "../../context/useChat";
import { useToast } from "../../context/ToastContext";

const EMOJIS = [
  "😊",
  "😂",
  "👍",
  "🙌",
  "🎉",
  "🔥",
  "💡",
  "📚",
  "✏️",
  "✅",
  "❤️",
  "🤔",
  "😅",
  "🙏",
  "✨",
  "🚀",
];

const MAX_LENGTH = 4000;

export default function ChatComposer({ conversation, draft, setDraft, textareaRef, onSent }) {
  const { sendTyping, connected, refreshConversations } = useChat();
  const toast = useToast();
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const ownRef = useRef(null);
  const inputRef = textareaRef || ownRef;
  const formRef = useRef(null);
  const wrapRef = useRef(null);
  const typingRef = useRef(false);
  const lastTypingAtRef = useRef(0);
  const stopTimerRef = useRef(null);

  const finishTyping = useCallback(() => {
    if (stopTimerRef.current) {
      clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (typingRef.current) {
      typingRef.current = false;
      sendTyping(conversation.id, false);
    }
    lastTypingAtRef.current = 0;
  }, [conversation.id, sendTyping]);

  useEffect(() => {
    return () => {
      if (stopTimerRef.current) {
        clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      if (typingRef.current) {
        typingRef.current = false;
        sendTyping(conversation.id, false);
      }
    };
  }, [conversation.id, sendTyping]);

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 168)}px`;
  }, [draft, inputRef]);

  useEffect(() => {
    if (!emojiOpen) return undefined;
    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setEmojiOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setEmojiOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [emojiOpen]);

  const handleDraftChange = (event) => {
    const next = event.target.value;
    setDraft(next);

    if (!connected) return;
    if (!next.trim()) {
      finishTyping();
      return;
    }

    const now = Date.now();
    if (!typingRef.current || now - lastTypingAtRef.current > 1400) {
      typingRef.current = true;
      lastTypingAtRef.current = now;
      sendTyping(conversation.id, true);
    }

    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    stopTimerRef.current = setTimeout(() => {
      stopTimerRef.current = null;
      if (typingRef.current) {
        typingRef.current = false;
        sendTyping(conversation.id, false);
      }
      lastTypingAtRef.current = 0;
    }, 2200);
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;

    finishTyping();
    setEmojiOpen(false);
    setSending(true);
    setDraft("");
    inputRef.current?.focus();

    try {
      const sent = await sendMessage(conversation.id, content);
      onSent?.(sent);
      if (!connected) refreshConversations().catch(() => {});
    } catch (error) {
      setDraft((current) => current || content);
      toast.err(msg(error));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  const insertEmoji = (emoji) => {
    setDraft((current) => `${current}${emoji}`);
    setEmojiOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const nearLimit = draft.length > MAX_LENGTH - 400;
  const firstName = conversation.otherUser?.name?.split(" ")[0] || "them";

  return (
    <form className="chat-composer" onSubmit={handleSubmit} ref={formRef}>
      <div className="chat-composer-box" ref={wrapRef}>
        <div className="chat-composer-emoji-wrap">
          <button
            type="button"
            className={`chat-composer-icon ${emojiOpen ? "active" : ""}`}
            onClick={() => setEmojiOpen((open) => !open)}
            aria-label="Add an emoji"
            aria-expanded={emojiOpen}
            title="Emoji"
          >
            <SmilePlus size={20} />
          </button>
          <AnimatePresence>
            {emojiOpen && (
              <motion.div
                className="chat-emoji-picker glass"
                role="menu"
                aria-label="Emoji picker"
                initial={{ opacity: 0, y: 8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
              >
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    role="menuitem"
                    onClick={() => insertEmoji(emoji)}
                    aria-label={`Insert ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <textarea
          ref={inputRef}
          className="chat-composer-input"
          rows={1}
          value={draft}
          onChange={handleDraftChange}
          onKeyDown={handleKeyDown}
          onBlur={finishTyping}
          placeholder={`Message ${firstName}…`}
          maxLength={MAX_LENGTH}
          aria-label={`Message ${conversation.otherUser?.name || "contact"}`}
        />

        <div className="chat-composer-actions">
          {nearLimit && (
            <span className="chat-composer-count">
              {draft.length}/{MAX_LENGTH}
            </span>
          )}
          <motion.button
            type="submit"
            className="chat-send-btn"
            whileTap={{ scale: 0.93 }}
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            title="Send message (Enter)"
          >
            {sending ? <span className="spin" aria-hidden="true" /> : <SendHorizontal size={19} />}
          </motion.button>
        </div>
      </div>

      <div className="chat-composer-foot">
        <span>
          <kbd>Enter</kbd> to send · <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
        </span>
        {connected ? (
          <span className="chat-composer-live">
            <i aria-hidden="true" /> Live delivery
          </span>
        ) : (
          <span className="chat-composer-offline">Reconnecting for live updates…</span>
        )}
      </div>
    </form>
  );
}
