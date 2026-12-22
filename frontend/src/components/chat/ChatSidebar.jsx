import { MessagesSquare, UserPlus, Users } from "lucide-react";
import { useChat } from "../../context/useChat";
import ConversationList from "./ConversationList";
import RequestsPanel from "./RequestsPanel";
import DiscoverPanel from "./DiscoverPanel";

const TABS = [
  { id: "chats", label: "Chats", icon: MessagesSquare },
  { id: "requests", label: "Requests", icon: UserPlus },
  { id: "discover", label: "People", icon: Users },
];

export default function ChatSidebar({
  panel,
  onPanelChange,
  activeId,
  onSelectConversation,
  onDiscover,
}) {
  const { unreadConversationCount, pendingRequestCount } = useChat();

  const badgeFor = (id) => {
    if (id === "chats") return unreadConversationCount;
    if (id === "requests") return pendingRequestCount;
    return 0;
  };

  return (
    <aside className="chat-sidebar" aria-label="Chat navigation">
      <div className="chat-side-tabs" role="tablist" aria-label="Chat sections">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const badge = badgeFor(tab.id);
          const selected = panel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`chat-side-tab ${selected ? "active" : ""}`}
              onClick={() => onPanelChange(tab.id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{tab.label}</span>
              {badge > 0 && (
                <span className="chat-side-tab-badge" aria-label={`${badge} waiting`}>
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="chat-side-body">
        {panel === "chats" && (
          <ConversationList
            activeId={activeId}
            onSelect={onSelectConversation}
            onDiscover={onDiscover}
          />
        )}
        {panel === "requests" && (
          <RequestsPanel onOpenConversation={onSelectConversation} />
        )}
        {panel === "discover" && (
          <DiscoverPanel onOpenConversation={onSelectConversation} />
        )}
      </div>
    </aside>
  );
}
