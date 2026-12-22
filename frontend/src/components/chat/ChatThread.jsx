import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { deleteMessage, editMessage, listMessages } from "../../api/chats";
import { msg } from "../../api/http";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/useChat";
import { useToast } from "../../context/ToastContext";
import {
  formatChatDay,
  formatChatTime,
  isEditedMessage,
  isSameChatDay,
  mergeMessage,
  mergeOlderMessages,
  roleLabel,
  splitLinkParts,
  compareMessages,
} from "../../utils/chat";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import ChatAvatar from "./ChatAvatar";
import ChatComposer from "./ChatComposer";

const PAGE_SIZE = 30;
const GROUP_GAP_MS = 5 * 60 * 1000;

const STARTERS = [
  "Hey! 👋 How's studying going?",
  "Quick question about today's lesson…",
  "Want to study together sometime?",
];

function MessageText({ content }) {
  const parts = useMemo(() => splitLinkParts(content), [content]);
  return parts.map((part, index) =>
    part.type === "link" ? (
      <a
        key={`${index}:${part.value}`}
        className="chat-msg-link"
        href={part.value}
        target="_blank"
        rel="noreferrer noopener"
      >
        {part.value}
      </a>
    ) : (
      <Fragment key={index}>{part.value}</Fragment>
    ),
  );
}

function TypingDots({ small = false }) {
  return (
    <span className={`chat-typing-dots ${small ? "mini" : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function MessageSkeletons() {
  return (
    <div className="chat-msg-skeletons" aria-hidden="true">
      <div className="chat-msg-skeleton theirs">
        <i />
        <i />
      </div>
      <div className="chat-msg-skeleton mine">
        <i />
      </div>
      <div className="chat-msg-skeleton theirs">
        <i />
        <i />
      </div>
      <div className="chat-msg-skeleton mine">
        <i />
        <i />
      </div>
    </div>
  );
}

export default function ChatThread({ conversation, onBack }) {
  const { user } = useAuth();
  const {
    subscribe,
    typingByConversation,
    connected,
    isOnline,
    markConversationRead,
    setActiveConversation,
  } = useChat();
  const toast = useToast();

  const other = conversation.otherUser;
  const firstName = other?.name?.split(" ")[0] || "them";
  const online = isOnline(other?.id);
  const typing = Boolean(typingByConversation[conversation.id]);

  const [messages, setMessages] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [draft, setDraft] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const editInputRef = useRef(null);
  const loadRequestRef = useRef(0);
  const initialScrollRef = useRef(true);

  const loadMessages = useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    setError("");
    try {
      const result = await listMessages(conversation.id, { limit: PAGE_SIZE });
      if (loadRequestRef.current !== requestId) return;
      const items = [...(result.items ?? [])].sort(compareMessages);
      setMessages(items);
      setNextCursor(result.nextCursor ?? null);
      markConversationRead(conversation.id);
    } catch (requestError) {
      if (loadRequestRef.current !== requestId) return;
      setError(msg(requestError));
    } finally {
      if (loadRequestRef.current === requestId) setLoading(false);
    }
  }, [conversation.id, markConversationRead]);

  useEffect(() => {
    let active = true;
    initialScrollRef.current = true;
    queueMicrotask(() => {
      if (active) loadMessages();
    });
    return () => {
      active = false;
      loadRequestRef.current += 1;
    };
  }, [conversation.id, loadMessages]);

  useEffect(() => {
    setActiveConversation(conversation.id);
    return () => setActiveConversation(null);
  }, [conversation.id, setActiveConversation]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") markConversationRead(conversation.id);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [conversation.id, markConversationRead]);

  useEffect(() => {
    const offNew = subscribe("message:new", (message) => {
      if (!message || message.conversationId !== conversation.id) return;
      const scroller = scrollRef.current;
      const near =
        !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
      setMessages((current) => mergeMessage(current, message));

      if (message.senderId === user.id || near) {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const node = scrollRef.current;
            if (!node) return;
            node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
            setIsNearBottom(true);
          }),
        );
      }
    });

    const offUpdated = subscribe("message:updated", (message) => {
      if (!message || message.conversationId !== conversation.id) return;
      setMessages((current) =>
        current.map((item) => (item.id === message.id ? message : item)),
      );
    });

    const offDeleted = subscribe("message:deleted", (payload) => {
      if (!payload || payload.conversationId !== conversation.id) return;
      setMessages((current) => current.filter((item) => item.id !== payload.id));
      setDeleteTarget((current) => (current?.id === payload.id ? null : current));
      setEditingId((current) => (current === payload.id ? null : current));
    });

    const offRead = subscribe("conversation:read", (payload) => {
      if (!payload || payload.conversationId !== conversation.id) return;
      if (payload.readerId === user.id) return;
      setMessages((current) =>
        current.map((item) =>
          item.senderId === user.id && !item.isRead ? { ...item, isRead: true } : item,
        ),
      );
    });

    return () => {
      offNew();
      offUpdated();
      offDeleted();
      offRead();
    };
  }, [conversation.id, subscribe, user.id]);

  useLayoutEffect(() => {
    if (loading || !initialScrollRef.current) return;
    initialScrollRef.current = false;
    const scroller = scrollRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    setIsNearBottom(true);
  }, [conversation.id, loading, messages.length]);

  const refreshMessages = () => {
    initialScrollRef.current = true;
    loadMessages();
  };

  const handleScroll = () => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const near = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;
    setIsNearBottom(near);
  };

  const jumpToLatest = () => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
    setIsNearBottom(true);
  };

  const loadOlder = async () => {
    if (!nextCursor || loadingOlder) return;
    const scroller = scrollRef.current;
    const previousHeight = scroller?.scrollHeight ?? 0;
    const previousTop = scroller?.scrollTop ?? 0;
    setLoadingOlder(true);
    try {
      const result = await listMessages(conversation.id, {
        cursor: nextCursor,
        limit: PAGE_SIZE,
      });
      setMessages((current) => mergeOlderMessages(current, result.items ?? []));
      setNextCursor(result.nextCursor ?? null);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const node = scrollRef.current;
          if (!node) return;
          node.scrollTop = node.scrollHeight - previousHeight + previousTop;
        }),
      );
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setLoadingOlder(false);
    }
  };

  const startEdit = (message) => {
    setEditingId(message.id);
    setEditText(message.content);
    setEditError("");
    setDeleteTarget(null);
    requestAnimationFrame(() => {
      const input = editInputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText("");
    setEditError("");
  };

  const saveEdit = async () => {
    if (!editingId || savingEdit) return;
    const content = editText.trim();
    if (!content) {
      setEditError("Message can't be empty.");
      return;
    }
    const original = messages.find((message) => message.id === editingId);
    if (original && content === original.content) {
      cancelEdit();
      return;
    }

    setSavingEdit(true);
    setEditError("");
    try {
      const updated = await editMessage(editingId, content);
      setMessages((current) =>
        current.map((message) =>
          message.id === updated.id ? updated : message,
        ),
      );
      cancelEdit();
    } catch (requestError) {
      setEditError(msg(requestError));
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteMessage(deleteTarget.id);
      setMessages((current) => current.filter((message) => message.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.ok("Message deleted");
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setDeleting(false);
    }
  };

  const rows = useMemo(() => {
    const result = [];
    messages.forEach((message, index) => {
      const previous = messages[index - 1];
      const next = messages[index + 1];
      const newDay = !previous || !isSameChatDay(previous.createdAt, message.createdAt);
      const sameAsPrevious =
        previous &&
        !newDay &&
        previous.senderId === message.senderId &&
        new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() <
          GROUP_GAP_MS;
      const sameAsNext =
        next &&
        isSameChatDay(message.createdAt, next.createdAt) &&
        next.senderId === message.senderId &&
        new Date(next.createdAt).getTime() - new Date(message.createdAt).getTime() <
          GROUP_GAP_MS;
      result.push({
        message,
        newDay,
        firstInGroup: !sameAsPrevious,
        lastInGroup: !sameAsNext,
      });
    });
    return result;
  }, [messages]);

  const applyStarter = (text) => {
    setDraft(text);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleSent = (message) => {
    if (message?.conversationId === conversation.id) {
      setMessages((current) => mergeMessage(current, message));
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const node = scrollRef.current;
        if (!node) return;
        node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
        setIsNearBottom(true);
      }),
    );
  };

  return (
    <section className="chat-thread" aria-label={`Conversation with ${other?.name || "contact"}`}>
      <header className="chat-thread-head">
        <button
          type="button"
          className="chat-back-btn"
          onClick={onBack}
          aria-label="Back to conversations"
          title="Back to chats"
        >
          <ArrowLeft size={20} />
        </button>
        <ChatAvatar user={other} size={42} online={online} />
        <div className="chat-thread-who">
          <div className="chat-thread-name">
            <b>{other?.name}</b>
            <span className={`role ${other?.role}`}>{roleLabel(other?.role)}</span>
          </div>
          <span
            className={`chat-thread-status ${typing ? "typing" : online ? "online" : ""}`}
            aria-live="polite"
          >
            {typing ? (
              <>
                <TypingDots small /> typing…
              </>
            ) : online ? (
              "Online now"
            ) : (
              "Offline"
            )}
          </span>
        </div>
        <div className="chat-thread-actions">
          <span
            className={`chat-live-pill ${connected ? "online" : ""}`}
            title={
              connected
                ? "Real-time updates are connected"
                : "Reconnecting to real-time updates"
            }
          >
            <i aria-hidden="true" /> {connected ? "Live" : "Syncing"}
          </span>
          <button
            type="button"
            className="chat-mini-icon"
            onClick={refreshMessages}
            disabled={loading}
            aria-label="Refresh messages"
            title="Refresh messages"
          >
            <RefreshCw size={16} className={loading ? "spin" : ""} />
          </button>
        </div>
      </header>

      <div className="chat-messages-wrap">
        <div
          className={`chat-messages ${loading ? "is-loading" : ""}`}
          ref={scrollRef}
          onScroll={handleScroll}
          aria-live="polite"
          aria-busy={loading}
        >
          {loading ? (
            <MessageSkeletons />
          ) : error ? (
            <div className="chat-thread-error">
              <Alert>{error}</Alert>
              <Button type="button" variant="ghost" className="sm" onClick={refreshMessages}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              {nextCursor && (
                <div className="chat-load-older">
                  <button type="button" onClick={loadOlder} disabled={loadingOlder}>
                    {loadingOlder && <span className="spin" aria-hidden="true" />}
                    {loadingOlder ? "Loading earlier messages…" : "Load earlier messages"}
                  </button>
                </div>
              )}
              {!nextCursor && messages.length > 0 && (
                <div className="chat-history-start">
                  <span>Beginning of your conversation</span>
                </div>
              )}

              {messages.length === 0 ? (
                <div className="chat-thread-empty">
                  <div className="chat-thread-empty-art" aria-hidden="true">
                    <span className="chat-empty-spark one">
                      <Sparkles size={16} />
                    </span>
                    <ChatAvatar user={other} size={62} online={online} />
                    <span className="chat-empty-spark two">
                      <Sparkles size={12} />
                    </span>
                  </div>
                  <h3>Say hello to {firstName}</h3>
                  <p>
                    No messages yet. Break the ice with a simple hello or pick a starter below.
                  </p>
                  <div className="chat-starters">
                    {STARTERS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => applyStarter(starter)}
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                rows.map(({ message, newDay, firstInGroup, lastInGroup }) => {
                  const isMine = message.senderId === user.id;
                  const isEditing = editingId === message.id;
                  return (
                    <Fragment key={message.id}>
                      {newDay && (
                        <div className="chat-day-divider">
                          <span>{formatChatDay(message.createdAt)}</span>
                        </div>
                      )}
                      <div
                        className={`chat-msg-row ${isMine ? "mine" : "theirs"} ${
                          firstInGroup ? "is-first" : ""
                        } ${lastInGroup ? "is-last" : ""}`}
                      >
                        {!isMine && (
                          <span className="chat-msg-avatar" aria-hidden="true">
                            {lastInGroup && (
                              <ChatAvatar user={other} size={32} showStatus={false} />
                            )}
                          </span>
                        )}
                        <div className="chat-msg-content">
                          {isMine && !isEditing && (
                            <div className="chat-msg-tools">
                              <button
                                type="button"
                                onClick={() => startEdit(message)}
                                aria-label="Edit message"
                                title="Edit message"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className="danger"
                                onClick={() => setDeleteTarget(message)}
                                aria-label="Delete message"
                                title="Delete message"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}

                          {isEditing ? (
                            <form
                              className="chat-msg-edit"
                              onSubmit={(event) => {
                                event.preventDefault();
                                saveEdit();
                              }}
                            >
                              <textarea
                                ref={editInputRef}
                                rows={2}
                                value={editText}
                                maxLength={4000}
                                onChange={(event) => {
                                  setEditText(event.target.value);
                                  if (editError) setEditError("");
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Escape") {
                                    event.preventDefault();
                                    cancelEdit();
                                  } else if (
                                    event.key === "Enter" &&
                                    (event.metaKey || event.ctrlKey)
                                  ) {
                                    event.preventDefault();
                                    saveEdit();
                                  }
                                }}
                                aria-label="Edit message"
                              />
                              <div className="chat-msg-edit-foot">
                                {editError ? (
                                  <span className="chat-msg-edit-error" role="alert">
                                    {editError}
                                  </span>
                                ) : (
                                  <span className="chat-msg-edit-hint">
                                    {editText.length}/4000
                                  </span>
                                )}
                                <div className="chat-msg-edit-actions">
                                  <button
                                    type="button"
                                    className="chat-edit-cancel"
                                    onClick={cancelEdit}
                                    disabled={savingEdit}
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    className="chat-edit-save"
                                    disabled={savingEdit || !editText.trim()}
                                  >
                                    {savingEdit ? "Saving…" : "Save"}
                                  </button>
                                </div>
                              </div>
                            </form>
                          ) : (
                            <div className={`chat-msg-bubble ${isMine ? "mine" : "theirs"}`}>
                              <MessageText content={message.content} />
                            </div>
                          )}

                          {lastInGroup && !isEditing && (
                            <div className={`chat-msg-meta ${isMine ? "mine" : ""}`}>
                              <time dateTime={message.createdAt}>
                                {formatChatTime(message.createdAt)}
                              </time>
                              {isEditedMessage(message) && (
                                <span className="chat-msg-edited">edited</span>
                              )}
                              {isMine && (
                                <span
                                  className={`chat-msg-receipt ${message.isRead ? "read" : ""}`}
                                  title={message.isRead ? "Read" : "Sent"}
                                  aria-label={message.isRead ? "Read" : "Sent"}
                                >
                                  {message.isRead ? (
                                    <CheckCheck size={14} />
                                  ) : (
                                    <Check size={14} />
                                  )}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </Fragment>
                  );
                })
              )}

              {typing && !loading && !error && (
                <div className="chat-msg-row theirs is-last chat-typing-row">
                  <span className="chat-msg-avatar" aria-hidden="true">
                    <ChatAvatar user={other} size={32} showStatus={false} />
                  </span>
                  <div className="chat-msg-content">
                    <div className="chat-msg-bubble theirs chat-typing-bubble">
                      <TypingDots />
                      <span className="sr-only">{firstName} is typing</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <AnimatePresence>
          {!loading && !error && messages.length > 0 && !isNearBottom && (
            <motion.button
              type="button"
              className="chat-jump-latest"
              onClick={jumpToLatest}
              initial={{ opacity: 0, y: 8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ duration: 0.15 }}
            >
              <ArrowDown size={15} /> Latest
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <ChatComposer
        conversation={conversation}
        draft={draft}
        setDraft={setDraft}
        textareaRef={textareaRef}
        onSent={handleSent}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this message?"
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
      >
        This message will be removed for both you and {firstName}.
      </ConfirmDialog>
    </section>
  );
}
