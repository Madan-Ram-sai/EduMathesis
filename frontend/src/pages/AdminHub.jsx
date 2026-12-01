import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { GraduationCap, Plus, ShieldCheck, Trash2, UserRoundX, Users } from "lucide-react";
import { createCommunity, deleteCommunity, getCommunityMembers, listCommunities, removeCommunityMember } from "../api/communities";
import { msg } from "../api/http";
import { useToast } from "../context/ToastContext";
import { fmtDate } from "../utils/validate";
import TeacherRequests from "./TeacherRequests";
import Teachers from "./Teachers";
import GlassCard from "../components/ui/GlassCard";
import { Field } from "../components/ui/Field";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import Avatar from "../components/ui/Avatar";

const MEMBER_PAGE_SIZE = 15;
const SECTIONS = [
  { id: "communities", label: "Communities", icon: Users },
  { id: "requests", label: "Teacher requests", icon: ShieldCheck },
  { id: "teachers", label: "Teacher roles", icon: GraduationCap },
];

export default function AdminHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get("section");
  const activeSection = SECTIONS.some(({ id }) => id === requestedSection) ? requestedSection : "communities";

  return (
    <div className="admin-hub">
      <GlassCard className="panel">
        <span className="community-eyebrow"><ShieldCheck size={16} /> Administration</span>
        <h1>Admin <span className="hl">management</span></h1>
        <p className="sub">Manage communities, teacher requests, and teacher roles from one place.</p>
      </GlassCard>

      <div className="admin-hub-layout">
        <nav className="admin-hub-sidebar" role="tablist" aria-orientation="vertical" aria-label="Admin management sections">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={`admin-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={activeSection === id}
              aria-controls="admin-section"
              className={activeSection === id ? "on" : ""}
              onClick={() => setSearchParams(id === "communities" ? {} : { section: id })}
            >
              <Icon size={17} /> {label}
            </button>
          ))}
        </nav>

        <div className="admin-hub-content" id="admin-section" role="tabpanel" aria-labelledby={`admin-tab-${activeSection}`}>
          {activeSection === "communities" ? (
            <CommunityManagement />
          ) : activeSection === "requests" ? (
            <TeacherRequests />
          ) : (
            <Teachers adminMode />
          )}
        </div>
      </div>
    </div>
  );
}

function CommunityManagement() {
  const toast = useToast();
  const [communities, setCommunities] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [newCommunity, setNewCommunity] = useState({ name: "", description: "" });
  const [working, setWorking] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [membersState, setMembersState] = useState(null);
  const [memberPage, setMemberPage] = useState(1);
  const [memberVersion, setMemberVersion] = useState(0);
  const [memberWorking, setMemberWorking] = useState("");
  const memberKey = JSON.stringify([selectedId, memberPage, memberVersion]);

  useEffect(() => {
    let active = true;
    listCommunities()
      .then((items) => active && (setCommunities(items), setLoadError("")))
      .catch((error) => active && (setCommunities([]), setLoadError(msg(error))));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    getCommunityMembers(selectedId, { page: memberPage, limit: MEMBER_PAGE_SIZE })
      .then((data) => active && setMembersState({ key: memberKey, data, error: "" }))
      .catch((error) => active && setMembersState({ key: memberKey, data: null, error: msg(error) }));
    return () => {
      active = false;
    };
  }, [selectedId, memberPage, memberVersion, memberKey]);

  const create = async (event) => {
    event.preventDefault();
    setWorking("create");
    setActionError("");
    try {
      const created = await createCommunity(newCommunity);
      setNewCommunity({ name: "", description: "" });
      setCommunities((items) => [...(items || []), { ...created, memberCount: 1 }].sort((a, b) => a.name.localeCompare(b.name)));
      toast.ok("Community created");
    } catch (error) {
      setActionError(msg(error));
    } finally {
      setWorking("");
    }
  };

  const removeCommunity = async (community) => {
    if (!window.confirm(`Delete "${community.name}"? It will be hidden from members, but its data will be retained.`)) return;
    setWorking(community.id);
    setActionError("");
    try {
      await deleteCommunity(community.id);
      setCommunities((items) => items.filter((item) => item.id !== community.id));
      if (selectedId === community.id) setSelectedId("");
      toast.ok("Community deleted");
    } catch (error) {
      setActionError(msg(error));
    } finally {
      setWorking("");
    }
  };

  const removeMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} from this community?`)) return;
    setMemberWorking(member.id);
    setActionError("");
    try {
      await removeCommunityMember(selectedId, member.id);
      setMemberVersion((version) => version + 1);
      setCommunities((items) => items.map((item) => item.id === selectedId
        ? { ...item, memberCount: Math.max(0, item.memberCount - 1) }
        : item));
      toast.ok(`${member.name} removed from the community`);
    } catch (error) {
      setActionError(msg(error));
    } finally {
      setMemberWorking("");
    }
  };

  const selectedCommunity = communities?.find((community) => community.id === selectedId);
  const currentMembersState = membersState?.key === memberKey ? membersState : null;
  const members = currentMembersState?.data;

  return (
    <div className="admin-community-management">
      {actionError && <Alert>{actionError}</Alert>}
      <GlassCard className="admin-community-create">
        <h2><Plus size={19} /> Create a community</h2>
        <p>Set up a space for a class or study group.</p>
        <form className="form" onSubmit={create}>
          <Field label="Community name" value={newCommunity.name} onChange={(event) => setNewCommunity((current) => ({ ...current, name: event.target.value }))} maxLength={100} required />
          <Field label="Description" as="textarea" rows={3} value={newCommunity.description} onChange={(event) => setNewCommunity((current) => ({ ...current, description: event.target.value }))} maxLength={500} placeholder="What will members learn or do here?" />
          <Button className="sm" type="submit" loading={working === "create"} disabled={!!working || newCommunity.name.trim().length < 2} icon={<Plus size={16} />}>
            Create community
          </Button>
        </form>
      </GlassCard>

      <section className="admin-community-list">
        <div className="community-list-heading">
          <div>
            <h2>Manage communities</h2>
            <p>{communities?.length ?? 0} {communities?.length === 1 ? "community" : "communities"}</p>
          </div>
        </div>
        {loadError && <Alert>{loadError}</Alert>}
        {communities === null ? (
          <div className="grid"><div className="skel" /><div className="skel" /></div>
        ) : communities.length ? (
          <div className="admin-community-items">
            {communities.map((community) => (
              <GlassCard className="admin-community-row" key={community.id}>
                <div className="admin-community-info">
                  <h3>{community.name}</h3>
                  <p>{community.memberCount} {community.memberCount === 1 ? "member" : "members"} · Created {fmtDate(community.createdAt)}</p>
                </div>
                <div className="admin-community-actions">
                  <Button className="sm" variant="ghost" onClick={() => { setSelectedId(community.id); setMemberPage(1); setActionError(""); }}>
                    {selectedId === community.id ? "Managing members" : "Manage members"}
                  </Button>
                  <Button className="sm" variant="ghost" loading={working === community.id} disabled={!!working} onClick={() => removeCommunity(community)} icon={<Trash2 size={15} />}>
                    Delete
                  </Button>
                </div>
              </GlassCard>
            ))}
          </div>
        ) : !loadError ? (
          <GlassCard className="empty"><Users size={34} /><h3>No communities yet</h3><p>Create a community to get started.</p></GlassCard>
        ) : null}
      </section>

      {selectedCommunity && (
        <section className="admin-community-members">
          <GlassCard className="admin-members-heading">
            <div>
              <h2>Members · {selectedCommunity.name}</h2>
              <p>Remove a member from this community.</p>
            </div>
            <Button className="sm" variant="ghost" onClick={() => setSelectedId("")}>Close</Button>
          </GlassCard>
          {currentMembersState?.error && <Alert>{currentMembersState.error}</Alert>}
          {!currentMembersState ? (
            <div className="grid"><div className="skel" /></div>
          ) : members?.members.length ? (
            <>
              <div className="grid">
                {members.members.map((member) => (
                  <GlassCard className="person" key={member.id}>
                    <Avatar user={member} size={48} />
                    <div className="who">
                      <b>{member.name} <span className={`role ${member.role}`}>{member.role}</span></b>
                      <small>@{member.username}</small>
                      <small>Joined {fmtDate(member.joinedAt)}</small>
                    </div>
                    <Button className="sm" variant="ghost" loading={memberWorking === member.id} disabled={!!memberWorking} onClick={() => removeMember(member)} icon={<UserRoundX size={15} />}>
                      Remove
                    </Button>
                  </GlassCard>
                ))}
              </div>
              {members.total > MEMBER_PAGE_SIZE && (
                <div className="community-pagination">
                  <Button className="sm" variant="ghost" disabled={memberPage <= 1} onClick={() => setMemberPage((page) => page - 1)}>Previous</Button>
                  <span>Page {memberPage} of {Math.ceil(members.total / members.limit)}</span>
                  <Button className="sm" variant="ghost" disabled={memberPage * members.limit >= members.total} onClick={() => setMemberPage((page) => page + 1)}>Next</Button>
                </div>
              )}
            </>
          ) : currentMembersState.error ? null : (
            <GlassCard className="empty"><Users size={34} /><h3>No members found</h3><p>This community currently has no members.</p></GlassCard>
          )}
        </section>
      )}
    </div>
  );
}
