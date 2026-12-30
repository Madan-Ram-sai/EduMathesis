import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BellOff, Search, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/useNotifications";
import { joinCommunity, listCommunities } from "../api/communities";
import { msg } from "../api/http";
import { fmtDate } from "../utils/validate";
import { useCommunityActions } from "../hooks/useCommunityActions";
import GlassCard from "../components/ui/GlassCard";
import SkeletonCard from "../components/ui/Skeleton";
import { Field } from "../components/ui/Field";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import CommunityContextMenu from "../components/community/CommunityContextMenu";

export default function Communities() {
  const { user } = useAuth();
  const { communityUnreadCounts, refreshUnreadCount } = useNotifications();
  const navigate = useNavigate();
  const [communityList, setCommunityList] = useState({ query: null, items: null, error: "" });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [working, setWorking] = useState("");
  const [actionError, setActionError] = useState("");

  const {
    mutedCommunityIds,
    mutingCommunityId,
    leaving,
    menuState,
    confirmCommunity,
    closeMenu,
    openContextMenu,
    handleContextKeyDown,
    toggleCommunityMute,
    requestLeave,
    cancelLeave,
    confirmLeave,
  } = useCommunityActions({
    onError: setActionError,
    onLeft: (leftCommunity) => {
      setCommunityList((current) =>
        current.items
          ? {
              ...current,
              items: current.items.filter((item) => item.id !== leftCommunity.id),
            }
          : current,
      );
    },
  });

  useEffect(() => {
    refreshUnreadCount().catch(() => {});
  }, [refreshUnreadCount]);

  useEffect(() => {
    let active = true;
    listCommunities(query)
      .then((items) => active && setCommunityList({ query, items, error: "" }))
      .catch((e) => {
        if (active) {
          setCommunityList({ query, items: [], error: msg(e) });
        }
      });
    return () => {
      active = false;
    };
  }, [query]);

  const currentList = communityList.query === query ? communityList : null;
  const communities = currentList?.items ?? null;

  const join = async (event) => {
    event.preventDefault();
    setWorking("join");
    setActionError("");
    try {
      const community = await joinCommunity(joinCode);
      navigate(`/communities/${community.id}`);
    } catch (e) {
      setActionError(msg(e));
    } finally {
      setWorking("");
    }
  };

  return (
    <div className="community-page">
      <GlassCard className="panel community-heading">
        <div>
          <span className="community-eyebrow"><Users size={15} /> Learn and grow </span>
          <h1>Your <span className="hl">communities</span></h1>
          <p className="sub">Join a class with an invite code, or open one of your communities to see posts and lessons.</p>
        </div>
      </GlassCard>

      {actionError && <Alert>{actionError}</Alert>}
      {currentList?.error && <Alert>{currentList.error}</Alert>}

      <div className="community-tools">
        <GlassCard className="community-tool">
          <h2>Join a community</h2>
          <p>Enter the invite code your teacher shared with you.</p>
          <form className="community-inline-form" onSubmit={join}>
            <Field label="Invite code" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="e.g. 4K8P2ABC" required autoComplete="off" />
            <Button className="sm" type="submit" loading={working === "join"} disabled={!!working || !joinCode.trim()} icon={<ArrowRight size={16} />}>
              Join
            </Button>
          </form>
        </GlassCard>
      </div>

      <div className="community-list-heading">
        <div>
          <h2>{user.role === "admin" ? "All communities" : "Your communities"}</h2>
          <p>{communities?.length ?? 0} {communities?.length === 1 ? "community" : "communities"}</p>
        </div>
        <form className="community-search" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
          <Field label="Search communities" icon={Search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" />
          <Button type="submit" className="sm" variant="ghost">Search</Button>
        </form>
      </div>

      {communities === null ? (
        <div className="grid">{[0, 1, 2].map((item) => <SkeletonCard key={item} />)}</div>
      ) : currentList?.error ? null : communities.length === 0 ? (
        <GlassCard className="empty">
          <Users size={36} />
          <h3>{query ? "No matches" : "No communities yet"}</h3>
          <p>{query ? "Try another name, or clear the search." : "Ask your teacher for an invite code to join a class."}</p>
          {query && <Button className="sm" variant="ghost" onClick={() => { setSearch(""); setQuery(""); }}>Clear search</Button>}
        </GlassCard>
      ) : (
        <div className="grid">
          {communities.map((community, index) => {
            const isMuted = mutedCommunityIds.has(community.id);
            const unread = communityUnreadCounts[community.id] ?? 0;
            return (
              <GlassCard
                as={Link}
                to={`/communities/${community.id}`}
                className="community-card reveal-card"
                key={community.id}
                style={{ "--reveal-delay": `${Math.min(index, 8) * 80}ms` }}
                onContextMenu={(event) => openContextMenu(event, community)}
                onKeyDown={(event) => handleContextKeyDown(event, community)}
              >
                <div className="community-card-top">
                  <div className="community-card-icon reveal-media"><Users size={22} /></div>
                  <div className="community-card-status reveal-copy">
                    {isMuted && (
                      <span className="community-muted-pill" title="Notifications muted">
                        <BellOff size={13} aria-hidden="true" /> Muted
                      </span>
                    )}
                    {unread > 0 && (
                      <span
                        className="community-unread-badge"
                        aria-label={`${unread} unread ${unread === 1 ? "update" : "updates"}`}
                        title={`${unread} unread ${unread === 1 ? "update" : "updates"}`}
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                </div>
                <h3 className="reveal-copy">{community.name}</h3>
                <p className="reveal-copy">{community.description || "A place to learn and share together."}</p>
                <div className="community-card-meta reveal-copy">
                  <span>{community.memberCount} {community.memberCount === 1 ? "member" : "members"}</span>
                  <span>Created {fmtDate(community.createdAt)}</span>
                </div>
                <span className="community-card-link reveal-copy">Open community <ArrowRight size={16} /></span>
              </GlassCard>
            );
          })}
        </div>
      )}

      <CommunityContextMenu
        menuState={menuState}
        confirmCommunity={confirmCommunity}
        mutedCommunityIds={mutedCommunityIds}
        mutingCommunityId={mutingCommunityId}
        leaving={leaving}
        onCloseMenu={closeMenu}
        onToggleMute={toggleCommunityMute}
        onRequestLeave={requestLeave}
        onCancelLeave={cancelLeave}
        onConfirmLeave={confirmLeave}
      />
    </div>
  );
}
