import { useState } from "react";
import {
  Check,
  CheckCheck,
  Clock,
  Inbox,
  RefreshCw,
  Send,
  UserPlus,
  X,
} from "lucide-react";
import { useChat } from "../../context/useChat";
import { useToast } from "../../context/ToastContext";
import { msg } from "../../api/http";
import { formatChatListTime, roleLabel } from "../../utils/chat";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ChatAvatar from "./ChatAvatar";

const STATUS_COPY = {
  accepted: "Accepted",
  rejected: "Declined",
};

export default function RequestsPanel({ onOpenConversation }) {
  const {
    receivedRequests,
    sentRequests,
    requestsLoading,
    requestsLoaded,
    requestsError,
    refreshRequests,
    respondRequest,
    isOnline,
  } = useChat();
  const toast = useToast();
  const [box, setBox] = useState("received");
  const [busy, setBusy] = useState("");

  const source = box === "received" ? receivedRequests : sentRequests;
  const pending = source.filter((request) => request.status === "pending");
  const history = source.filter((request) => request.status !== "pending");

  const handleRespond = async (request, status) => {
    setBusy(`${request.id}:${status}`);
    try {
      const result = await respondRequest(request.id, status);
      if (status === "accepted") {
        toast.ok(`You and ${request.sender.name} can chat now`);
        if (result.conversation) onOpenConversation(result.conversation.id);
      } else {
        toast.ok("Chat request declined");
      }
    } catch (error) {
      toast.err(msg(error));
    } finally {
      setBusy("");
    }
  };

  const renderCard = (request) => {
    const person = box === "received" ? request.sender : request.receiver;
    const isPending = request.status === "pending";
    const acceptBusy = busy === `${request.id}:accepted`;
    const rejectBusy = busy === `${request.id}:rejected`;
    const anyBusy = busy.startsWith(`${request.id}:`);
    const timestamp =
      request.status === "pending"
        ? request.createdAt
        : request.respondedAt || request.updatedAt || request.createdAt;

    return (
      <article key={request.id} className={`chat-request-card ${request.status}`}>
        <div className="chat-request-top">
          <ChatAvatar user={person} size={44} online={isOnline(person.id)} />
          <div className="chat-request-who">
            <b>{person.name}</b>
            <small>
              @{person.username} <span className={`role ${person.role}`}>{roleLabel(person.role)}</span>
            </small>
          </div>
          <time dateTime={timestamp}>{formatChatListTime(timestamp)}</time>
        </div>

        {box === "received" && isPending && (
          <p className="chat-request-note">Would like to start a chat with you.</p>
        )}

        {box === "received" && isPending && (
          <div className="chat-request-actions">
            <Button
              type="button"
              className="sm"
              loading={acceptBusy}
              disabled={anyBusy}
              icon={<Check size={15} />}
              onClick={() => handleRespond(request, "accepted")}
            >
              Accept
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="sm"
              loading={rejectBusy}
              disabled={anyBusy}
              icon={<X size={15} />}
              onClick={() => handleRespond(request, "rejected")}
            >
              Decline
            </Button>
          </div>
        )}

        {box === "sent" && isPending && (
          <div className="chat-request-status pending">
            <Clock size={14} aria-hidden="true" /> Waiting for a reply
          </div>
        )}

        {!isPending && (
          <div className={`chat-request-status ${request.status}`}>
            {request.status === "accepted" ? (
              <CheckCheck size={15} aria-hidden="true" />
            ) : (
              <X size={15} aria-hidden="true" />
            )}
            {STATUS_COPY[request.status] || request.status}
            <span>{box === "received" ? "by you" : "by them"}</span>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="chat-requests-panel">
      <div className="chat-panel-toolbar">
        <div className="chat-segment" role="tablist" aria-label="Request direction">
          <button
            type="button"
            role="tab"
            aria-selected={box === "received"}
            className={box === "received" ? "active" : ""}
            onClick={() => setBox("received")}
          >
            <Inbox size={14} aria-hidden="true" /> Received
            {receivedRequests.filter((item) => item.status === "pending").length > 0 && (
              <span className="chat-segment-count">
                {receivedRequests.filter((item) => item.status === "pending").length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={box === "sent"}
            className={box === "sent" ? "active" : ""}
            onClick={() => setBox("sent")}
          >
            <Send size={14} aria-hidden="true" /> Sent
          </button>
        </div>
        <button
          type="button"
          className="chat-mini-icon"
          onClick={() => refreshRequests().catch(() => {})}
          disabled={requestsLoading}
          aria-label="Refresh chat requests"
          title="Refresh requests"
        >
          <RefreshCw size={15} className={requestsLoading ? "spin" : ""} />
        </button>
      </div>

      <div className="chat-requests-scroll">
        {!requestsLoaded && requestsLoading ? (
          <div className="chat-request-skeletons" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <div key={item} className="chat-request-skeleton">
                <span className="chat-skel-avatar" />
                <span className="chat-skel-copy">
                  <i />
                  <i />
                </span>
              </div>
            ))}
          </div>
        ) : requestsError && source.length === 0 ? (
          <div className="chat-side-empty">
            <Alert>{requestsError}</Alert>
            <Button
              type="button"
              variant="ghost"
              className="sm"
              loading={requestsLoading}
              onClick={() => refreshRequests().catch(() => {})}
            >
              Try again
            </Button>
          </div>
        ) : source.length === 0 ? (
          <div className="chat-side-empty">
            <span className="chat-empty-icon">
              {box === "received" ? <Inbox size={24} /> : <Send size={22} />}
            </span>
            <h3>{box === "received" ? "No requests yet" : "No sent requests"}</h3>
            <p>
              {box === "received"
                ? "When someone asks to chat with you, their request will wait here."
                : "Open People to find classmates and teachers to chat with."}
            </p>
          </div>
        ) : (
          <div className="chat-request-groups">
            {requestsError && (
              <Alert>
                {requestsError}
                <button
                  type="button"
                  className="linkish chat-inline-link"
                  onClick={() => refreshRequests().catch(() => {})}
                >
                  Retry
                </button>
              </Alert>
            )}

            {pending.length > 0 && (
              <section className="chat-request-group" aria-label="Pending requests">
                <h3 className="chat-group-label">
                  {box === "received" ? "Waiting for your reply" : "Pending"}
                  <span>{pending.length}</span>
                </h3>
                <div className="chat-request-list">{pending.map(renderCard)}</div>
              </section>
            )}

            {box === "received" && pending.length === 0 && history.length > 0 && (
              <div className="chat-caught-up">
                <CheckCheck size={16} aria-hidden="true" /> No requests waiting for a reply
              </div>
            )}

            {history.length > 0 && (
              <section className="chat-request-group" aria-label="Earlier requests">
                <h3 className="chat-group-label">
                  Earlier <span>{history.length}</span>
                </h3>
                <div className="chat-request-list">{history.map(renderCard)}</div>
              </section>
            )}

            {box === "sent" && pending.length === 0 && history.length === 0 && (
              <div className="chat-side-empty">
                <span className="chat-empty-icon">
                  <UserPlus size={22} />
                </span>
                <h3>No sent requests</h3>
                <p>Find someone in People and say hello.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
