import { useEffect, useState } from "react";
import { Check, Clock, MessageCircle, RefreshCw, Search, UserPlus, X } from "lucide-react";
import { searchChatUsers } from "../../api/chats";
import { msg } from "../../api/http";
import { useAuth } from "../../context/AuthContext";
import { useChat } from "../../context/useChat";
import { useToast } from "../../context/ToastContext";
import { roleLabel } from "../../utils/chat";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ChatAvatar from "./ChatAvatar";

function PersonSkeleton() {
  return (
    <div className="chat-person-skeleton" aria-hidden="true">
      <span className="chat-skel-avatar" />
      <span className="chat-skel-copy">
        <i />
        <i />
      </span>
    </div>
  );
}

export default function DiscoverPanel({ onOpenConversation }) {
  const { user } = useAuth();
  const { sendRequest, respondRequest, subscribe, isOnline } = useChat();
  const toast = useToast();

  const [query, setQuery] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let active = true;

    const timer = setTimeout(
      () => {
        if (!active) return;
        setLoading(true);
        searchChatUsers({ q: query.trim(), limit: 12 })
          .then((rows) => {
            if (!active) return;
            setPeople(rows);
            setError("");
          })
          .catch((requestError) => {
            if (!active) return;
            setPeople([]);
            setError(msg(requestError));
          })
          .finally(() => {
            if (!active) return;
            setLoading(false);
            setLoaded(true);
          });
      },
      query.trim() ? 280 : 0,
    );

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, reloadKey]);

  useEffect(() => {
    const offNew = subscribe("chat:request:new", (request) => {
      if (!request) return;
      if (request.senderId === user.id) {
        setPeople((current) =>
          current.map((person) =>
            person.id === request.receiverId
              ? {
                  ...person,
                  connection: { status: "request_sent", requestId: request.id },
                }
              : person,
          ),
        );
      } else if (request.receiverId === user.id) {
        setPeople((current) =>
          current.map((person) =>
            person.id === request.senderId
              ? {
                  ...person,
                  connection: { status: "request_received", requestId: request.id },
                }
              : person,
          ),
        );
      }
    });

    const offUpdated = subscribe("chat:request:updated", (payload) => {
      const request = payload?.request;
      if (!request) return;
      setPeople((current) =>
        current.map((person) => {
          if (request.senderId === user.id && person.id === request.receiverId) {
            if (request.status === "accepted") {
              return {
                ...person,
                connection: payload.conversation
                  ? { status: "connected", conversationId: payload.conversation.id }
                  : { status: "none" },
              };
            }
            if (request.status === "rejected") {
              return { ...person, connection: { status: "none" } };
            }
          }
          if (request.receiverId === user.id && person.id === request.senderId) {
            if (request.status === "pending") {
              return {
                ...person,
                connection: { status: "request_received", requestId: request.id },
              };
            }
            if (request.status === "accepted" && payload.conversation) {
              return {
                ...person,
                connection: { status: "connected", conversationId: payload.conversation.id },
              };
            }
            if (request.status === "rejected") {
              return { ...person, connection: { status: "none" } };
            }
          }
          return person;
        }),
      );
    });

    return () => {
      offNew();
      offUpdated();
    };
  }, [subscribe, user.id]);

  const updateConnection = (personId, connection) => {
    setPeople((current) =>
      current.map((person) => (person.id === personId ? { ...person, connection } : person)),
    );
  };

  const handleSayHi = async (person) => {
    setBusy(`request:${person.id}`);
    try {
      const request = await sendRequest(person.id);
      updateConnection(person.id, { status: "request_sent", requestId: request.id });
      toast.ok(`Chat request sent to ${person.name.split(" ")[0]}`);
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setBusy("");
    }
  };

  const handleAccept = async (person, connection) => {
    setBusy(`accept:${person.id}`);
    try {
      const result = await respondRequest(connection.requestId, "accepted");
      const conversationId = result.conversation?.id;
      updateConnection(
        person.id,
        conversationId
          ? { status: "connected", conversationId }
          : { status: "none" },
      );
      toast.ok(`You and ${person.name} can chat now`);
      if (conversationId) onOpenConversation(conversationId);
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setBusy("");
    }
  };

  const handleDecline = async (person, connection) => {
    setBusy(`decline:${person.id}`);
    try {
      await respondRequest(connection.requestId, "rejected");
      updateConnection(person.id, { status: "none" });
      toast.ok("Chat request declined");
    } catch (requestError) {
      toast.err(msg(requestError));
    } finally {
      setBusy("");
    }
  };

  const renderAction = (person) => {
    const connection = person.connection || { status: "none" };
    const isBusy = busy.endsWith(`:${person.id}`);

    if (connection.status === "connected") {
      return (
        <Button
          type="button"
          className="sm"
          icon={<MessageCircle size={15} />}
          onClick={() => onOpenConversation(connection.conversationId)}
        >
          Message
        </Button>
      );
    }

    if (connection.status === "request_sent") {
      return (
        <span className="chat-chip pending">
          <Clock size={13} aria-hidden="true" /> Request sent
        </span>
      );
    }

    if (connection.status === "request_received") {
      return (
        <div className="chat-person-accept">
          <Button
            type="button"
            className="sm"
            loading={busy === `accept:${person.id}`}
            disabled={isBusy}
            icon={<Check size={15} />}
            onClick={() => handleAccept(person, connection)}
          >
            Accept
          </Button>
          <button
            type="button"
            className="chat-mini-icon danger"
            onClick={() => handleDecline(person, connection)}
            disabled={isBusy}
            aria-label={`Decline chat request from ${person.name}`}
            title="Decline request"
          >
            <X size={15} />
          </button>
        </div>
      );
    }

    return (
      <Button
        type="button"
        variant="ghost"
        className="sm chat-sayhi-btn"
        loading={busy === `request:${person.id}`}
        disabled={isBusy}
        icon={<UserPlus size={15} />}
        onClick={() => handleSayHi(person)}
      >
        Say hi
      </Button>
    );
  };

  return (
    <div className="chat-discover-panel">
      <div className="chat-discover-head">
        <label className="chat-search-box">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people by name or username"
            aria-label="Search people"
          />
          {loading && loaded && <span className="spin chat-search-spin" aria-hidden="true" />}
        </label>
        <p>Send a chat request to someone new. Once they accept, you can start talking.</p>
      </div>

      <div className="chat-discover-scroll">
        {error && !loading ? (
          <div className="chat-side-empty">
            <Alert>{error}</Alert>
            <Button
              type="button"
              variant="ghost"
              className="sm"
              icon={<RefreshCw size={15} />}
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </Button>
          </div>
        ) : (loading && people.length === 0) || (!loaded && loading) ? (
          <div className="chat-people-list">
            {[0, 1, 2, 3].map((item) => (
              <PersonSkeleton key={item} />
            ))}
          </div>
        ) : people.length === 0 ? (
          <div className="chat-side-empty">
            <span className="chat-empty-icon">
              <Search size={22} />
            </span>
            <h3>No one found</h3>
            <p>Try a different name or username.</p>
            {query && (
              <Button
                type="button"
                variant="ghost"
                className="sm"
                onClick={() => setQuery("")}
              >
                Clear search
              </Button>
            )}
          </div>
        ) : (
          <div className={`chat-people-list ${loading ? "is-refreshing" : ""}`}>
            {people.map((person) => {
              const online = isOnline(person.id);
              return (
                <article key={person.id} className="chat-person-card">
                  <ChatAvatar user={person} size={46} online={online} />
                  <div className="chat-person-copy">
                    <div className="chat-person-name">
                      <b>{person.name}</b>
                      <span className={`role ${person.role}`}>{roleLabel(person.role)}</span>
                    </div>
                    <small>@{person.username}</small>
                    <div className="chat-person-foot">
                      <span className={`chat-person-presence ${online ? "online" : ""}`}>
                        <i aria-hidden="true" /> {online ? "Online now" : "Offline"}
                      </span>
                      <div className="chat-person-action">{renderAction(person)}</div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
