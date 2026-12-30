import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckSquare, ChevronRight, GraduationCap, Plus, Search, ShieldCheck, Square, Trash2, UserRoundX, Users, X } from "lucide-react";
import { createCommunity, deleteCommunity, getCommunityMembers, listCommunities, removeCommunityMembers } from "../api/communities";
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
import AvatarWave from "../components/ui/AvatarWave";
import SkeletonCard from "../components/ui/Skeleton";
import ConfirmDialog from "../components/ui/ConfirmDialog";

const MEMBER_PAGE_SIZE = 15;
const SECTIONS = [
  { id: "communities", label: "Communities", icon: Users },
  { id: "requests", label: "Teacher requests", icon: ShieldCheck },
  { id: "teachers", label: "Teacher roles", icon: GraduationCap },
];

export default function AdminHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { communityId } = useParams();
  const requestedSection = searchParams.get("section");
  const activeSection = SECTIONS.some(({ id }) => id === requestedSection) ? requestedSection : "communities";

  if (communityId) return <CommunityMembersPage communityId={communityId} />;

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
  const navigate = useNavigate();
  const toast = useToast();
  const [communities, setCommunities] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [newCommunity, setNewCommunity] = useState({ name: "", description: "" });
  const [working, setWorking] = useState("");
  const [confirmDeleteCommunity, setConfirmDeleteCommunity] = useState(null);

  useEffect(() => {
    let active = true;
    listCommunities()
      .then((items) => active && (setCommunities(items), setLoadError("")))
      .catch((error) => active && (setCommunities([]), setLoadError(msg(error))));
    return () => {
      active = false;
    };
  }, []);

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

  const removeCommunity = async () => {
    if (!confirmDeleteCommunity || working) return;
    const community = confirmDeleteCommunity;
    setWorking(community.id);
    setActionError("");
    try {
      await deleteCommunity(community.id);
      setCommunities((items) => items.filter((item) => item.id !== community.id));
      setConfirmDeleteCommunity(null);
      toast.ok("Community deleted");
    } catch (error) {
      setConfirmDeleteCommunity(null);
      setActionError(msg(error));
    } finally {
      setWorking("");
    }
  };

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
          <div className="admin-community-items">{[0, 1].map((item) => <SkeletonCard key={item} />)}</div>
        ) : communities.length ? (
          <div className="admin-community-items">
            {communities.map((community, index) => (
              <GlassCard
                className="admin-community-row reveal-card"
                key={community.id}
                style={{ "--reveal-delay": `${Math.min(index, 8) * 70}ms` }}
              >
                <div className="admin-community-info reveal-copy">
                  <h3>{community.name}</h3>
                  <p>{community.memberCount} {community.memberCount === 1 ? "member" : "members"} · Created {fmtDate(community.createdAt)}</p>
                </div>
                <div className="admin-community-actions reveal-copy">
                  <Button className="sm" variant="ghost" onClick={() => navigate(`/admin/communities/${community.id}/members`)}>
                    Manage members
                  </Button>
                  <Button className="sm" variant="ghost" loading={working === community.id} disabled={!!working} onClick={() => setConfirmDeleteCommunity(community)} icon={<Trash2 size={15} />}>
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

      <ConfirmDialog
        open={!!confirmDeleteCommunity}
        title={`Delete ${confirmDeleteCommunity?.name || "community"}?`}
        confirmLabel="Yes, delete"
        busyLabel="Deleting…"
        busy={!!working && working === confirmDeleteCommunity?.id}
        onCancel={() => !working && setConfirmDeleteCommunity(null)}
        onConfirm={removeCommunity}
      >
        <p>
          Delete <strong>{confirmDeleteCommunity?.name}</strong>? It will be hidden from members,
          but its data will be retained.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function CommunityMembersPage({ communityId }) {
  const toast = useToast();
  const [communitiesState, setCommunitiesState] = useState({ items: null, error: "" });
  const [membersState, setMembersState] = useState(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [memberPage, setMemberPage] = useState(1);
  const [memberVersion, setMemberVersion] = useState(0);
  const [removing, setRemoving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [selectionState, setSelectionState] = useState({ communityId: "", byId: {} });
  const [lastSelectedId, setLastSelectedId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [confirmMembers, setConfirmMembers] = useState(null);

  const menuRef = useRef(null);
  const dialogRef = useRef(null);

  const memberKey = JSON.stringify([communityId, memberPage, memberQuery, memberVersion]);

  useEffect(() => {
    let active = true;
    listCommunities()
      .then((items) => active && setCommunitiesState({ items, error: "" }))
      .catch((error) => active && setCommunitiesState({ items: null, error: msg(error) }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCommunityMembers(communityId, {
      page: memberPage,
      limit: MEMBER_PAGE_SIZE,
      ...(memberQuery ? { q: memberQuery } : {}),
    })
      .then((data) => active && setMembersState({ key: memberKey, data, error: "" }))
      .catch((error) => active && setMembersState({ key: memberKey, data: null, error: msg(error) }));
    return () => {
      active = false;
    };
  }, [communityId, memberPage, memberQuery, memberVersion, memberKey]);

  const currentCommunity = communitiesState.items?.find((community) => community.id === communityId);
  const currentMembersState = membersState?.key === memberKey ? membersState : null;
  const members = currentMembersState?.data;
  const visibleMembers = members?.members ?? [];
  const selectedById = selectionState.communityId === communityId ? selectionState.byId : {};
  const selectedIds = new Set(Object.keys(selectedById));
  const selectedMembers = Object.values(selectedById);
  const studentMembers = visibleMembers.filter((m) => m.role === "student");
  const allVisibleSelected =
    visibleMembers.length > 0 && visibleMembers.every((m) => selectedIds.has(m.id));

  const updateSelection = useCallback(
    (updater) => {
      setSelectionState((prev) => {
        const base = prev.communityId === communityId ? prev.byId : {};
        return { communityId, byId: updater({ ...base }) };
      });
    },
    [communityId],
  );

  const clearSelection = useCallback(() => {
    setSelectionState({ communityId, byId: {} });
    setLastSelectedId(null);
  }, [communityId]);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!contextMenu || !el) return;
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const left = Math.min(Math.max(pad, contextMenu.x), Math.max(pad, window.innerWidth - rect.width - pad));
    const top = Math.min(Math.max(pad, contextMenu.y), Math.max(pad, window.innerHeight - rect.height - pad));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [contextMenu]);

  useEffect(() => {
    if (!contextMenu) return undefined;

    menuRef.current?.querySelector('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });

    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target) && !event.target.closest(".admin-member-check")) {
        closeContextMenu();
      }
    };
    const onDismiss = () => closeContextMenu();
    const onEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        const trigger = contextMenu.triggerEl;
        closeContextMenu();
        trigger?.focus?.({ preventScroll: true });
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onEscape);
    window.addEventListener("scroll", onDismiss, true);
    window.addEventListener("resize", onDismiss);
    window.addEventListener("blur", onDismiss);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onEscape);
      window.removeEventListener("scroll", onDismiss, true);
      window.removeEventListener("resize", onDismiss);
      window.removeEventListener("blur", onDismiss);
    };
  }, [contextMenu, closeContextMenu]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmMembers?.length && !dialog.open) dialog.showModal();
    if (!confirmMembers?.length && dialog.open) dialog.close();
  }, [confirmMembers]);

  const searchMembers = (event) => {
    event.preventDefault();
    setMemberPage(1);
    setMemberQuery(memberSearch.trim());
    setContextMenu(null);
  };

  const toggleMemberSelection = (member, { shiftKey = false } = {}) => {
    setContextMenu(null);
    if (shiftKey && lastSelectedId) {
      const startIndex = visibleMembers.findIndex((m) => m.id === lastSelectedId);
      const endIndex = visibleMembers.findIndex((m) => m.id === member.id);
      if (startIndex !== -1 && endIndex !== -1) {
        const [from, to] = startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
        const rangeMembers = visibleMembers.slice(from, to + 1);
        updateSelection((next) => {
          for (const item of rangeMembers) next[item.id] = item;
          return next;
        });
        setLastSelectedId(member.id);
        return;
      }
    }

    updateSelection((next) => {
      if (next[member.id]) delete next[member.id];
      else next[member.id] = member;
      return next;
    });
    setLastSelectedId(member.id);
  };

  const selectMembers = (list) => {
    updateSelection((next) => {
      for (const item of list) next[item.id] = item;
      return next;
    });
    setLastSelectedId(list[list.length - 1]?.id ?? null);
  };

  const deselectMembers = (list) => {
    updateSelection((next) => {
      for (const item of list) delete next[item.id];
      return next;
    });
  };

  const handleCardClick = (event, member) => {
    if (event.target.closest("button, input, label, a")) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || selectedIds.size > 0) {
      toggleMemberSelection(member, { shiftKey: event.shiftKey });
    }
  };

  const openMemberContextMenu = (event, member) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      member,
      x: event.clientX,
      y: event.clientY,
      triggerEl: event.currentTarget,
    });
  };

  const handleCardKeyDown = (event, member) => {
    const isMenuKey = event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
    if (!isMenuKey) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setContextMenu({
      member,
      x: rect.left + Math.min(rect.width * 0.5, 140),
      y: rect.bottom,
      triggerEl: event.currentTarget,
    });
  };

  const handleMenuKeyDown = (event) => {
    if (event.key === "Tab") {
      closeContextMenu();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]:not(:disabled)') ?? [])];
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : current < 0
            ? event.key === "ArrowUp"
              ? items.length - 1
              : 0
            : (current + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
    items[nextIndex].focus({ preventScroll: true });
  };

  const requestRemove = (targets) => {
    if (!targets?.length || removing) return;
    closeContextMenu();
    setConfirmMembers(targets);
  };

  const confirmRemove = async () => {
    if (!confirmMembers?.length || removing) return;
    const targets = confirmMembers;
    const ids = targets.map((m) => m.id);
    setRemoving(true);
    setActionError("");
    try {
      const result = await removeCommunityMembers(communityId, ids);
      const removedCount = result?.removedCount ?? ids.length;
      const removedVisibleCount = visibleMembers.filter((m) => ids.includes(m.id)).length;
      setConfirmMembers(null);
      updateSelection((next) => {
        for (const id of ids) delete next[id];
        return next;
      });
      setLastSelectedId(null);
      setCommunitiesState((prev) =>
        prev.items
          ? {
              ...prev,
              items: prev.items.map((c) =>
                c.id === communityId
                  ? { ...c, memberCount: Math.max(0, (c.memberCount ?? 0) - removedCount) }
                  : c,
              ),
            }
          : prev,
      );
      if (removedVisibleCount >= visibleMembers.length && memberPage > 1) {
        setMemberPage((page) => page - 1);
      } else {
        setMemberVersion((version) => version + 1);
      }
      toast.ok(
        targets.length === 1
          ? `${targets[0].name} removed from the community`
          : `${removedCount} members removed from the community`,
      );
    } catch (error) {
      setConfirmMembers(null);
      setActionError(msg(error));
    } finally {
      setRemoving(false);
    }
  };

  const showSelectionControls = selectedIds.size > 0 || !!contextMenu;

  const menuTargetMembers = contextMenu
    ? selectedMembers.length > 0 && selectedIds.has(contextMenu.member.id)
      ? selectedMembers
      : [contextMenu.member]
    : [];

  const confirmSummary = !confirmMembers?.length
    ? ""
    : confirmMembers.length === 1
      ? confirmMembers[0].name
      : confirmMembers.length <= 3
        ? confirmMembers.map((m) => m.name).join(", ")
        : `${confirmMembers[0].name}, ${confirmMembers[1].name}, and ${confirmMembers.length - 2} others`;

  return (
    <div className="admin-member-layout">
      <aside className="admin-member-sidebar">
        <h2><Users size={18} /> All communities</h2>
        {communitiesState.error ? (
          <Alert>{communitiesState.error}</Alert>
        ) : communitiesState.items?.length ? (
          <nav aria-label="All communities" className="admin-member-community-list">
            {communitiesState.items.map((community) => {
              const isCurrent = community.id === communityId;
              return (
                <Link
                  key={community.id}
                  to={`/admin/communities/${community.id}/members`}
                  className={`admin-member-community${isCurrent ? " active" : ""}`}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  <span className="admin-member-community-icon" aria-hidden="true">{community.name.slice(0, 1).toUpperCase()}</span>
                  <span>{community.name}</span>
                </Link>
              );
            })}
          </nav>
        ) : communitiesState.items ? (
          <p className="community-sidebar-status">No communities yet.</p>
        ) : (
          <p className="community-sidebar-status">Loading communities…</p>
        )}
      </aside>

      <section className="admin-member-content">
        <nav className="admin-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/admin">Admin</Link>
          <ChevronRight size={15} aria-hidden="true" />
          <Link to="/admin?section=communities">Communities</Link>
          <ChevronRight size={15} aria-hidden="true" />
          <span aria-current="page">Manage members</span>
        </nav>

        <div className="admin-member-heading">
          <div>
            <h1>{currentCommunity?.name || "Manage members"}</h1>
            <p>{currentCommunity ? `${currentCommunity.memberCount} ${currentCommunity.memberCount === 1 ? "member" : "members"} · Tip: select or right-click cards for bulk actions` : "View and manage community members."}</p>
          </div>
          <form className="admin-member-search" onSubmit={searchMembers}>
            <Field label="Search members" icon={Search} value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search by name" />
            <Button className="sm" type="submit" variant="ghost">Search</Button>
          </form>
        </div>

        {selectedIds.size > 0 && (
          <GlassCard className="admin-member-bulkbar">
            <div className="admin-member-bulk-info">
              <strong>{selectedIds.size} selected</strong>
            </div>
            <div className="admin-member-bulk-actions">
              {studentMembers.length > 0 && (
                <Button
                  className="sm"
                  variant="ghost"
                  disabled={removing}
                  onClick={() => selectMembers(studentMembers)}
                >
                  Select students ({studentMembers.length})
                </Button>
              )}
              {visibleMembers.length > 0 && (
                <Button
                  className="sm"
                  variant="ghost"
                  disabled={removing}
                  onClick={() =>
                    allVisibleSelected
                      ? deselectMembers(visibleMembers)
                      : selectMembers(visibleMembers)
                  }
                >
                  {allVisibleSelected
                    ? "Deselect page"
                    : `Select page (${visibleMembers.length})`}
                </Button>
              )}
              <Button className="sm" variant="ghost" disabled={removing} onClick={clearSelection} icon={<X size={14} />}>
                Clear
              </Button>
              <Button
                className="sm"
                variant="danger"
                loading={removing}
                disabled={removing}
                onClick={() => requestRemove(selectedMembers)}
                icon={<UserRoundX size={15} />}
              >
                Remove ({selectedIds.size})
              </Button>
            </div>
          </GlassCard>
        )}

        {actionError && <Alert>{actionError}</Alert>}
        {currentMembersState?.error && <Alert>{currentMembersState.error}</Alert>}
        {!currentMembersState ? (
          <div className="grid">{[0, 1, 2].map((item) => <SkeletonCard key={item} variant="person" />)}</div>
        ) : visibleMembers.length ? (
          <>
            <AvatarWave className="admin-member-cards">
              {visibleMembers.map((member, index) => {
                const isSelected = selectedIds.has(member.id);
                return (
                  <GlassCard
                    className={`admin-member-card reveal-card ${isSelected ? "selected" : ""}`}
                    key={member.id}
                    style={{ "--reveal-delay": `${Math.min(index, 8) * 60}ms` }}
                    tabIndex={0}
                    onClick={(event) => handleCardClick(event, member)}
                    onContextMenu={(event) => openMemberContextMenu(event, member)}
                    onKeyDown={(event) => handleCardKeyDown(event, member)}
                  >
                    {showSelectionControls && (
                      <label
                        className="admin-member-check"
                        title={isSelected ? `Deselect ${member.name}` : `Select ${member.name}`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={removing}
                          aria-label={`Select ${member.name}`}
                          onChange={(event) =>
                            toggleMemberSelection(member, { shiftKey: event.nativeEvent.shiftKey })
                          }
                        />
                      </label>
                    )}
                    <Avatar user={member} size={48} className="reveal-media" />
                    <div className="who reveal-copy">
                      <b>{member.name} <span className={`role ${member.role}`}>{member.role}</span></b>
                      <small>@{member.username}</small>
                      <small>Joined {fmtDate(member.joinedAt)}</small>
                    </div>
                    <Button
                      className="sm"
                      variant="ghost"
                      loading={removing && confirmMembers?.some((m) => m.id === member.id)}
                      disabled={removing}
                      onClick={() => requestRemove([member])}
                      icon={<UserRoundX size={15} />}
                    >
                      Remove
                    </Button>
                  </GlassCard>
                );
              })}
            </AvatarWave>
            {members.total > MEMBER_PAGE_SIZE && (
              <div className="community-pagination">
                <Button className="sm" variant="ghost" disabled={memberPage <= 1} onClick={() => setMemberPage((page) => page - 1)}>Previous</Button>
                <span>Page {memberPage} of {Math.ceil(members.total / members.limit)}</span>
                <Button className="sm" variant="ghost" disabled={memberPage * members.limit >= members.total} onClick={() => setMemberPage((page) => page + 1)}>Next</Button>
              </div>
            )}
          </>
        ) : currentMembersState.error ? null : (
          <GlassCard className="empty"><Users size={34} /><h3>No members found</h3><p>{memberQuery ? "Try another name." : "This community currently has no members."}</p></GlassCard>
        )}
      </section>

      <AnimatePresence>
        {contextMenu && (
          <motion.div
            ref={menuRef}
            className="community-context-menu glass"
            role="menu"
            aria-label="Member actions"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onKeyDown={handleMenuKeyDown}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
          >
            <div className="community-context-head">
              <b>
                {menuTargetMembers.length > 1
                  ? `${menuTargetMembers.length} members selected`
                  : contextMenu.member.name}
              </b>
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                toggleMemberSelection(contextMenu.member);
                closeContextMenu();
              }}
            >
              {selectedIds.has(contextMenu.member.id) ? (
                <Square size={15} aria-hidden="true" />
              ) : (
                <CheckSquare size={15} aria-hidden="true" />
              )}
              {selectedIds.has(contextMenu.member.id) ? "Deselect" : "Select"}
            </button>
            {studentMembers.length > 0 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  selectMembers(studentMembers);
                  closeContextMenu();
                }}
              >
                <Users size={15} aria-hidden="true" />
                Select all students ({studentMembers.length})
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                selectMembers(visibleMembers);
                closeContextMenu();
              }}
            >
              <CheckSquare size={15} aria-hidden="true" />
              Select all on page ({visibleMembers.length})
            </button>
            {selectedIds.size > 0 && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  clearSelection();
                  closeContextMenu();
                }}
              >
                <X size={15} aria-hidden="true" />
                Clear selection
              </button>
            )}
            <hr aria-hidden="true" />
            <button
              type="button"
              role="menuitem"
              className="danger"
              disabled={removing}
              onClick={() => requestRemove(menuTargetMembers)}
            >
              <UserRoundX size={15} aria-hidden="true" />
              {menuTargetMembers.length === 1
                ? `Remove ${menuTargetMembers[0].name}`
                : `Remove ${menuTargetMembers.length} selected`}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <dialog
        ref={dialogRef}
        className="community-leave-dialog"
        aria-labelledby="remove-members-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!removing) setConfirmMembers(null);
        }}
      >
        <h1 id="remove-members-title">
          {confirmMembers?.length === 1
            ? `Remove ${confirmMembers[0].name}?`
            : `Remove ${confirmMembers?.length ?? 0} members?`}
        </h1>
        <p>
          Are you sure you want to remove <strong>{confirmSummary}</strong> from{" "}
          <strong>{currentCommunity?.name || "this community"}</strong>?
        </p>
        <div className="community-leave-actions">
          <button
            type="button"
            className="community-leave-cancel"
            autoFocus
            onClick={() => setConfirmMembers(null)}
            disabled={removing}
          >
            Cancel
          </button>
          <button
            type="button"
            className="community-leave-confirm"
            onClick={confirmRemove}
            disabled={removing}
          >
            {removing ? "Removing…" : "Yes, remove"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
