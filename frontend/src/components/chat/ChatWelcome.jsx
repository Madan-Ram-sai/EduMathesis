import { ChevronRight, MessageCircle, MessagesSquare, Sparkles, UserPlus } from "lucide-react";
import { useChat } from "../../context/useChat";
import { previewText } from "../../utils/chat";
import Button from "../ui/Button";
import ChatAvatar from "./ChatAvatar";

export default function ChatWelcome({ onDiscover, onSelectConversation }) {
  const { conversations, isOnline } = useChat();
  const recent = conversations.slice(0, 3);

  return (
    <section className="chat-welcome" aria-label="Chat home">
      <div className="chat-welcome-art" aria-hidden="true">
        <span className="chat-welcome-ring ring-one" />
        <span className="chat-welcome-ring ring-two" />
        <span className="chat-welcome-orb main">
          <MessagesSquare size={38} />
        </span>
        <span className="chat-welcome-orb small one">
          <Sparkles size={14} />
        </span>
        <span className="chat-welcome-orb small two">
          <MessageCircle size={15} />
        </span>
      </div>

      <span className="chat-welcome-eyebrow">
        <Sparkles size={14} /> Your study lounge
      </span>
      <h2>
        Your study circle, <span className="hl">one message away</span>
      </h2>
      <p className="chat-welcome-copy">
        Pick a conversation to keep going, or reach out to someone new. Messages arrive live,
        so it feels like you&apos;re in the same room.
      </p>

      {recent.length > 0 && (
        <div className="chat-welcome-recent">
          <span className="chat-welcome-label">Jump back in</span>
          <div className="chat-welcome-people">
            {recent.map((conversation) => {
              const other = conversation.otherUser;
              const preview = conversation.lastMessage
                ? previewText(conversation.lastMessage.content)
                : "Start the conversation";
              return (
                <button
                  key={conversation.id}
                  type="button"
                  className="chat-welcome-person"
                  onClick={() => onSelectConversation(conversation.id)}
                >
                  <ChatAvatar user={other} size={38} online={isOnline(other.id)} />
                  <span className="chat-welcome-person-copy">
                    <b>{other.name}</b>
                    <small>{preview}</small>
                  </span>
                  {(conversation.unreadCount ?? 0) > 0 && (
                    <span className="chat-conv-unread">
                      {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
                    </span>
                  )}
                  <ChevronRight size={16} className="chat-welcome-chevron" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Button
        type="button"
        className="sm chat-welcome-cta"
        variant={recent.length > 0 ? "ghost" : "primary"}
        icon={<UserPlus size={16} />}
        onClick={onDiscover}
      >
        Find someone to chat with
      </Button>
    </section>
  );
}
