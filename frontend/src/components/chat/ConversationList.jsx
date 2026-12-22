import { useMemo, useState } from "react";
import { MessagesSquare, Search, UserPlus, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/useChat";
import { formatChatListTime, getConversationActivity, previewText } from "../../utils/chat";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ChatAvatar from "./ChatAvatar";

function ConversationSkeleton() {
  return (
    <div className="chat-conv-skeleton" aria-hidden="true">
      <span className="chat-skel-avatar" />
      <span className="chat-skel-copy">
        <i />
        <i />
      </span>
    </div>
  );
}

export default function ConversationList({ activeId, onSelect, onDiscover }) {
  const { user } = useAuth();
  const {
    conversations,
    conversationsLoading,
    conversationsLoaded,
    conversationsError,
    refreshConversations,
    isOnline,
  } = useChat();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const unreadCount = useMemo(
    () => conversations.filter((conversation) => (conversation.unreadCount ?? 0) > 0).length,
    [conversations],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return conversations.filter((conversation) => {
      if (filter === "unread" && !(conversation.unreadCount > 0)) return false;
      if (!needle) return true;
      const other = conversation.otherUser;
      return (
        other?.name?.toLowerCase().includes(needle) ||
        other?.username?.toLowerCase().includes(needle) ||
        conversation.lastMessage?.content?.toLowerCase().includes(needle)
      );
    });
  }, [conversations, filter, query]);

  return (
    <div className="chat-conv-panel">
      <div className="chat-conv-tools">
        <label className="chat-search-box">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
          />
          {query && (
            <button
              type="button"
              className="chat-search-clear"
              onClick={() => setQuery("")}
              aria-label="Clear conversation search"
            >
              <X size={14} />
            </button>
          )}
        </label>
        <div className="chat-filter-row" role="group" aria-label="Filter conversations">
          <button
            type="button"
            className={`chat-filter-pill ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
          >
            All chats <span>{conversations.length}</span>
          </button>
          <button
            type="button"
            className={`chat-filter-pill ${filter === "unread" ? "active" : ""}`}
            onClick={() => setFilter("unread")}
            aria-pressed={filter === "unread"}
          >
            Unread <span>{unreadCount}</span>
          </button>
        </div>
      </div>

      {conversationsError && conversations.length > 0 && (
        <div className="chat-inline-error" role="status">
          <span>Couldn&apos;t refresh chats.</span>
          <button
            type="button"
            onClick={() => refreshConversations().catch(() => {})}
            disabled={conversationsLoading}
          >
            Retry
          </button>
        </div>
      )}

      <div className="chat-conv-scroll">
        {!conversationsLoaded && conversationsLoading ? (
          <div className="chat-conv-list">
            {[0, 1, 2, 3, 4].map((item) => (
              <ConversationSkeleton key={item} />
            ))}
          </div>
        ) : conversationsError && conversations.length === 0 ? (
          <div className="chat-side-empty">
            <Alert>{conversationsError}</Alert>
            <Button
              type="button"
              variant="ghost"
              className="sm"
              loading={conversationsLoading}
              onClick={() => refreshConversations().catch(() => {})}
            >
              Try again
            </Button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="chat-side-empty">
            <span className="chat-empty-icon">
              <MessagesSquare size={24} />
            </span>
            <h3>No chats yet</h3>
            <p>Find a classmate or teacher and send a chat request to get started.</p>
            <Button
              type="button"
              className="sm"
              icon={<UserPlus size={15} />}
              onClick={onDiscover}
            >
              Find someone
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="chat-side-empty">
            <span className="chat-empty-icon">
              <Search size={22} />
            </span>
            <h3>{filter === "unread" && !query ? "You're all caught up" : "No matches"}</h3>
            <p>
              {filter === "unread" && !query
                ? "No unread conversations right now."
                : "Try another name or clear the filters."}
            </p>
            <Button
              type="button"
              variant="ghost"
              className="sm"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="chat-conv-list">
            {filtered.map((conversation) => {
              const other = conversation.otherUser;
              const unread = conversation.unreadCount ?? 0;
              const lastMessage = conversation.lastMessage;
              const preview = lastMessage
                ? `${lastMessage.senderId === user.id ? "You: " : ""}${previewText(lastMessage.content)}`
                : "Start the conversation";
              return (
                <button
                  key={conversation.id}
                  type="button"
                  className={`chat-conv-item ${activeId === conversation.id ? "active" : ""} ${unread > 0 ? "has-unread" : ""}`}
                  onClick={() => onSelect(conversation.id)}
                  aria-current={activeId === conversation.id ? "true" : undefined}
                >
                  <ChatAvatar user={other} size={48} online={isOnline(other.id)} />
                  <span className="chat-conv-copy">
                    <span className="chat-conv-top">
                      <b>{other.name}</b>
                      <time dateTime={getConversationActivity(conversation)}>
                        {formatChatListTime(getConversationActivity(conversation))}
                      </time>
                    </span>
                    <span className="chat-conv-bottom">
                      <span className="chat-conv-preview">{preview}</span>
                      {unread > 0 && (
                        <span
                          className="chat-conv-unread"
                          aria-label={`${unread} unread ${unread === 1 ? "message" : "messages"}`}
                        >
                          {unread > 99 ? "99+" : unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
