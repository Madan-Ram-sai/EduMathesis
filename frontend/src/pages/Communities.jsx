import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Plus, Search, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { createCommunity, joinCommunity, listCommunities } from "../api/communities";
import { msg } from "../api/http";
import { fmtDate } from "../utils/validate";
import GlassCard from "../components/ui/GlassCard";
import { Field } from "../components/ui/Field";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";

export default function Communities() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [communityList, setCommunityList] = useState({ query: null, items: null, error: "" });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newCommunity, setNewCommunity] = useState({ name: "", description: "" });
  const [working, setWorking] = useState("");
  const [actionError, setActionError] = useState("");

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

  const create = async (event) => {
    event.preventDefault();
    setWorking("create");
    setActionError("");
    try {
      const community = await createCommunity(newCommunity);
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
          <span className="community-eyebrow"><Users size={15} /> Learn together</span>
          <h1>Your <span className="hl">communities</span></h1>
          <p className="sub">Join a class with an invite code, or open one of your communities to see posts and lessons.</p>
        </div>
        {user.role === "admin" && (
          <Button className="sm" icon={<Plus size={17} />} onClick={() => setCreateOpen((open) => !open)}>
            {createOpen ? "Close form" : "Create community"}
          </Button>
        )}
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

        {createOpen && user.role === "admin" && (
          <GlassCard className="community-tool">
            <h2>Create a community</h2>
            <p>Set up a space for a class or study group.</p>
            <form className="form" onSubmit={create}>
              <Field label="Community name" value={newCommunity.name} onChange={(e) => setNewCommunity((s) => ({ ...s, name: e.target.value }))} maxLength={100} required />
              <Field label="Description" as="textarea" rows={3} value={newCommunity.description} onChange={(e) => setNewCommunity((s) => ({ ...s, description: e.target.value }))} maxLength={500} placeholder="What will members learn or do here?" />
              <Button className="sm" type="submit" loading={working === "create"} disabled={!!working || newCommunity.name.trim().length < 2} icon={<Plus size={16} />}>
                Create community
              </Button>
            </form>
          </GlassCard>
        )}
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
        <div className="grid">{[0, 1, 2].map((item) => <div key={item} className="skel" />)}</div>
      ) : currentList?.error ? null : communities.length === 0 ? (
        <GlassCard className="empty">
          <Users size={36} />
          <h3>{query ? "No matches" : "No communities yet"}</h3>
          <p>{query ? "Try another name, or clear the search." : "Ask your teacher for an invite code to join a class."}</p>
          {query && <Button className="sm" variant="ghost" onClick={() => { setSearch(""); setQuery(""); }}>Clear search</Button>}
        </GlassCard>
      ) : (
        <div className="grid">
          {communities.map((community) => (
            <GlassCard as={Link} to={`/communities/${community.id}`} className="community-card" key={community.id}>
              <div className="community-card-icon"><Users size={22} /></div>
              <h3>{community.name}</h3>
              <p>{community.description || "A place to learn and share together."}</p>
              <div className="community-card-meta">
                <span>{community.memberCount} {community.memberCount === 1 ? "member" : "members"}</span>
                <span>Created {fmtDate(community.createdAt)}</span>
              </div>
              <span className="community-card-link">Open community <ArrowRight size={16} /></span>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
