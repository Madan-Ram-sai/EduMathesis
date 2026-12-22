import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, MessagesSquare, RefreshCw, Sparkles, UserPlus, Users } from "lucide-react";
import { useChat } from "../context/useChat";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import GlassCard from "../components/ui/GlassCard";
import ChatSidebar from "../components/chat/ChatSidebar";
import ChatThread from "../components/chat/ChatThread";
import ChatWelcome from "../components/chat/ChatWelcome";

const PANELS = new Set(["chats", "requests", "discover"]);

export default function Chats() {
  const {
    conversations,
    conversationsLoading,
    conversationsLoaded,
    conversationsError,
    connected,
    onlineCount,
    refreshConversations,
  } = useChat();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeId = searchParams.get("c");
  const panelParam = searchParams.get("panel");
  const panel = PANELS.has(panelParam) ? panelParam : "chats";

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) || null,
    [activeId, conversations],
  );

  const setParams = useCallback(
    (updates) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === undefined || value === "") next.delete(key);
        else next.set(key, value);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const selectConversation = useCallback(
    (conversationId) => setParams({ c: conversationId, panel: null }),
    [setParams],
  );

  const changePanel = useCallback(
    (nextPanel) => setParams({ panel: nextPanel === "chats" ? null : nextPanel }),
    [setParams],
  );

  const backToSide = useCallback(() => setParams({ c: null, panel: null }), [setParams]);

  const threadOpen = Boolean(activeId);

  let stage;
  if (activeId) {
    if (activeConversation) {
      stage = (
        <ChatThread
          key={activeConversation.id}
          conversation={activeConversation}
          onBack={backToSide}
        />
      );
    } else if (!conversationsLoaded) {
      stage = (
        <div className="chat-stage-state">
          <div className="chat-state-card">
            <span className="spin big" aria-hidden="true" />
            <h2>Opening conversation…</h2>
            <p>Just a moment while we catch up on your messages.</p>
          </div>
        </div>
      );
    } else if (conversationsError) {
      stage = (
        <div className="chat-stage-state">
          <div className="chat-state-card">
            <Alert>{conversationsError}</Alert>
            <Button
              type="button"
              className="sm"
              loading={conversationsLoading}
              icon={<RefreshCw size={15} />}
              onClick={() => refreshConversations().catch(() => {})}
            >
              Try again
            </Button>
          </div>
        </div>
      );
    } else {
      stage = (
        <div className="chat-stage-state">
          <div className="chat-state-card">
            <span className="chat-empty-icon">
              <MessagesSquare size={24} />
            </span>
            <h2>Conversation not found</h2>
            <p>This chat may have been removed, or the link is out of date.</p>
            <Button
              type="button"
              variant="ghost"
              className="sm"
              icon={<ArrowLeft size={15} />}
              onClick={backToSide}
            >
              Back to chats
            </Button>
          </div>
        </div>
      );
    }
  } else {
    stage = (
      <ChatWelcome
        onDiscover={() => changePanel("discover")}
        onSelectConversation={selectConversation}
      />
    );
  }

  return (
    <div className="chat-page">
      <GlassCard className="chat-hero">
        <div className="chat-hero-copy">
          <span className="chat-eyebrow">
            <Sparkles size={15} /> Study lounge
          </span>
          <h1>
            Chats <span className="hl">in real time</span>
          </h1>
          <p>Ask a question, share a win, or plan a study session — right when it matters.</p>
        </div>
        <div className="chat-hero-side">
          <div className="chat-hero-stats">
            <div className="chat-stat">
              <span className="chat-stat-icon">
                <MessagesSquare size={17} aria-hidden="true" />
              </span>
              <span className="chat-stat-copy">
                <b>{conversationsLoaded ? conversations.length : "–"}</b>
                <small>{conversations.length === 1 ? "conversation" : "conversations"}</small>
              </span>
            </div>
            <div className="chat-stat">
              <span className="chat-stat-icon mint">
                <Users size={17} aria-hidden="true" />
              </span>
              <span className="chat-stat-copy">
                <b>{onlineCount}</b>
                <small>online now</small>
              </span>
            </div>
            <span
              className={`chat-hero-live ${connected ? "online" : ""}`}
              title={
                connected
                  ? "Real-time chat is connected"
                  : "Reconnecting to real-time chat"
              }
            >
              <i aria-hidden="true" /> {connected ? "Live" : "Connecting…"}
            </span>
          </div>
          <Button
            type="button"
            className="sm chat-find-btn"
            icon={<UserPlus size={15} />}
            onClick={() => changePanel("discover")}
          >
            Find someone
          </Button>
        </div>
      </GlassCard>

      <GlassCard className={`chat-shell ${threadOpen ? "thread-open" : ""}`}>
        <ChatSidebar
          panel={panel}
          onPanelChange={changePanel}
          activeId={activeId}
          onSelectConversation={selectConversation}
          onDiscover={() => changePanel("discover")}
        />
        <div className="chat-stage">{stage}</div>
      </GlassCard>
    </div>
  );
}
