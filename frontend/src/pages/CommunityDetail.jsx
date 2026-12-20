import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bell, BellOff, ClipboardList, Copy, DoorOpen, KeyRound, MessageSquare, Plus, Send, Users, Video } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  createCommunityJoinCode,
  getCommunity,
  getCommunityMembers,
  listCommunities,
} from "../api/communities";
import {
  createCommunityPost,
  createCommunityVideo,
  deleteContent,
  getVideoUploadSignature,
  listCommunityFeed,
  uploadVideoToCloudinary,
} from "../api/content";
import {
  listMutedContent,
  markAllNotificationsRead,
  muteContent,
  unmuteContent,
} from "../api/notifications";
import { msg } from "../api/http";
import { fmtDate } from "../utils/validate";
import { useNotifications } from "../context/useNotifications";
import { useCommunityActions } from "../hooks/useCommunityActions";
import GlassCard from "../components/ui/GlassCard";
import { Field } from "../components/ui/Field";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import Avatar from "../components/ui/Avatar";
import ContentCard from "../components/community/ContentCard";
import AssignmentsTab from "../components/community/AssignmentsTab";
import CommunityContextMenu from "../components/community/CommunityContextMenu";
import ConfirmDialog from "../components/ui/ConfirmDialog";

const PAGE_SIZE = 20;
const MEMBER_PAGE_SIZE = 12;

export default function CommunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { communityUnreadCounts, markCommunityReadLocally, refreshUnreadCount } = useNotifications();
  const toast = useToast();
  const [communityState, setCommunityState] = useState({ id: null, community: null, error: "" });
  const [communitiesState, setCommunitiesState] = useState({ items: null, error: "" });
  const [feedState, setFeedState] = useState({ key: "", items: null, nextCursor: null, error: "" });
  const [feedType, setFeedType] = useState("");
  const [feedVersion, setFeedVersion] = useState(0);
  const [loadingMoreKey, setLoadingMoreKey] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "assignments" || tabParam === "members" || tabParam === "create"
      ? tabParam
      : "feed";
  const setActiveTab = (tab) => {
    setSearchParams(tab === "feed" ? {} : { tab }, { replace: true });
  };
  const [postType, setPostType] = useState("general");
  const [postBody, setPostBody] = useState("");
  const [video, setVideo] = useState({ title: "", description: "", file: null });
  const videoInputRef = useRef(null);
  const clearedEntryForRef = useRef(null);
  const [working, setWorking] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [actionError, setActionError] = useState("");
  const [membersState, setMembersState] = useState({ key: "", data: null, error: "" });
  const [memberSearch, setMemberSearch] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [memberRole, setMemberRole] = useState("");
  const [memberPage, setMemberPage] = useState(1);
  const [joinCode, setJoinCode] = useState(null);
  const [codeOptions, setCodeOptions] = useState({ expiresInDays: "7", maxUses: "" });
  const [mutedContentIds, setMutedContentIds] = useState(() => new Set());
  const [mutingContentId, setMutingContentId] = useState("");
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const [deletingContent, setDeletingContent] = useState(false);
  const [deletedContentId, setDeletedContentId] = useState("");
  const feedKey = JSON.stringify([id, feedType, feedVersion]);
  const memberKey = JSON.stringify([id, memberPage, memberQuery, memberRole]);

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
      if (leftCommunity.id === id) {
        navigate("/communities");
        return;
      }
      setCommunitiesState((current) =>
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
    let active = true;
    listCommunities()
      .then((items) => active && setCommunitiesState({ items, error: "" }))
      .catch((e) => active && setCommunitiesState({ items: null, error: msg(e) }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCommunity(id)
      .then((value) => active && setCommunityState({ id, community: value, error: "" }))
      .catch((e) => active && setCommunityState({ id, community: null, error: msg(e) }));
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    listCommunityFeed(id, { ...(feedType ? { type: feedType } : {}), limit: PAGE_SIZE })
      .then((result) => {
        if (active) {
          setFeedState({ key: feedKey, items: result.items, nextCursor: result.nextCursor, error: "" });
        }
      })
      .catch((e) => active && setFeedState({ key: feedKey, items: null, nextCursor: null, error: msg(e) }));
    return () => {
      active = false;
    };
  }, [id, feedType, feedVersion, feedKey]);

  useEffect(() => {
    let active = true;
    listMutedContent(id)
      .then((res) => active && setMutedContentIds(new Set(res.contentIds || [])))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (activeTab !== "members") return undefined;
    let active = true;
    getCommunityMembers(id, {
      page: memberPage,
      limit: MEMBER_PAGE_SIZE,
      ...(memberQuery ? { q: memberQuery } : {}),
      ...(memberRole ? { role: memberRole } : {}),
    })
      .then((result) => active && setMembersState({ key: memberKey, data: result, error: "" }))
      .catch((e) => active && setMembersState({ key: memberKey, data: null, error: msg(e) }));
    return () => {
      active = false;
    };
  }, [activeTab, id, memberPage, memberQuery, memberRole, memberKey]);

  const communityCurrent = communityState.id === id ? communityState : null;
  const community = communityCurrent?.community ?? null;
  const communityError = communityCurrent?.error || "";
  const currentCommunityUnread = communityUnreadCounts[id] ?? 0;

  useEffect(() => {
    if (!community || community.id !== id || activeTab !== "feed") return undefined;
    const isInitialEntry = clearedEntryForRef.current !== id;
    if (!isInitialEntry && currentCommunityUnread === 0) return undefined;

    clearedEntryForRef.current = id;
    let active = true;
    markAllNotificationsRead({ communityId: id })
      .then((res) => {
        if (!active) return;
        markCommunityReadLocally(id);
        if (res?.updatedCount > 0) {
          refreshUnreadCount().catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeTab, community, currentCommunityUnread, id, markCommunityReadLocally, refreshUnreadCount]);
  const feedCurrent = feedState.key === feedKey ? feedState : null;
  const feed = feedCurrent?.items ?? null;
  const feedCursor = feedCurrent?.nextCursor ?? null;
  const feedError = feedCurrent?.error || "";
  const feedLoading = !feedCurrent || loadingMoreKey === feedKey;
  const membersCurrent = membersState.key === memberKey ? membersState : null;
  const members = membersCurrent?.data ?? null;
  const membersError = membersCurrent?.error || "";
  const isTeacher = user.role === "admin" || (user.role === "teacher" && !!community?.joinedAt);
  const canWrite = user.role === "admin" || !!community?.joinedAt;

  const publishPost = async (event) => {
    event.preventDefault();
    setWorking("post");
    setActionError("");
    try {
      await createCommunityPost(id, { type: postType, content: postBody.trim() });
      setPostBody("");
      setFeedVersion((version) => version + 1);
      toast.ok("Post shared");
    } catch (e) {
      setActionError(msg(e));
    } finally {
      setWorking("");
    }
  };

  const publishVideo = async (event) => {
    event.preventDefault();
    if (!video.file) {
      setActionError("Choose a video to upload.");
      return;
    }
    setWorking("video");
    setUploadProgress(0);
    setActionError("");
    try {
      const signature = await getVideoUploadSignature(id);
      const uploaded = await uploadVideoToCloudinary(video.file, signature, setUploadProgress);
      await createCommunityVideo(id, {
        title: video.title.trim(),
        description: video.description.trim(),
        videoUrl: uploaded.secure_url,
      });
      setVideo({ title: "", description: "", file: null });
      if (videoInputRef.current) videoInputRef.current.value = "";
      setFeedVersion((version) => version + 1);
      toast.ok("Video published");
    } catch (e) {
      setActionError(msg(e));
    } finally {
      setWorking("");
      setUploadProgress(0);
    }
  };

  const loadMore = async () => {
    if (!feedCursor || feedLoading) return;
    setLoadingMoreKey(feedKey);
    try {
      const result = await listCommunityFeed(id, {
        ...(feedType ? { type: feedType } : {}),
        cursor: feedCursor,
        limit: PAGE_SIZE,
      });
      setFeedState((current) => current.key === feedKey
        ? { ...current, items: [...(current.items || []), ...result.items], nextCursor: result.nextCursor, error: "" }
        : current);
    } catch (e) {
      setFeedState((current) => current.key === feedKey ? { ...current, error: msg(e) } : current);
    } finally {
      setLoadingMoreKey((current) => current === feedKey ? null : current);
    }
  };

  const confirmRemoveContent = async () => {
    if (!confirmDeleteItem || deletingContent) return;
    const item = confirmDeleteItem;
    setDeletingContent(true);
    try {
      await deleteContent(item.id);
      setFeedState((current) => current.key === feedKey
        ? { ...current, items: (current.items || []).filter((content) => content.id !== item.id) }
        : current);
      setDeletedContentId(item.id);
      setConfirmDeleteItem(null);
      toast.ok("Content deleted");
    } catch (e) {
      setConfirmDeleteItem(null);
      setFeedState((current) => current.key === feedKey ? { ...current, error: msg(e) } : current);
    } finally {
      setDeletingContent(false);
    }
  };

  const makeJoinCode = async (event) => {
    event.preventDefault();
    setWorking("code");
    setActionError("");
    try {
      const generated = await createCommunityJoinCode(id, {
        expiresInDays: Number(codeOptions.expiresInDays),
        ...(codeOptions.maxUses ? { maxUses: Number(codeOptions.maxUses) } : {}),
      });
      setJoinCode(generated);
    } catch (e) {
      setActionError(msg(e));
    } finally {
      setWorking("");
    }
  };

  const copyJoinCode = async () => {
    try {
      await navigator.clipboard.writeText(joinCode.code);
      toast.ok("Invite code copied");
    } catch {
      setActionError("Could not copy the code. Select and copy it manually.");
    }
  };

  const isCommunityMuted = mutedCommunityIds.has(id);
  const mutingCommunity = mutingCommunityId === id;

  const toggleContentMute = async (item) => {
    if (mutingContentId) return;
    setMutingContentId(item.id);
    setActionError("");
    const currentlyMuted = mutedContentIds.has(item.id);
    try {
      if (currentlyMuted) {
        await unmuteContent(item.id);
        setMutedContentIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
        toast.ok("Notifications unmuted for this item");
      } else {
        await muteContent(item.id);
        setMutedContentIds((prev) => new Set(prev).add(item.id));
        toast.ok("Notifications muted for this item");
      }
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setMutingContentId("");
    }
  };

  if (communityError) {
    return <GlassCard className="panel"><Alert>{communityError}</Alert><Link className="soft" to="/communities">Back to communities</Link></GlassCard>;
  }
  if (!community) return <div className="skel" />;

  return (
    <div className="community-shell">
      <aside className="community-sidebar">
        <h2><Users size={18} /> Communities</h2>
        {communitiesState.error ? (
          <Alert>{communitiesState.error}</Alert>
        ) : communitiesState.items?.length ? (
          <nav aria-label="Communities" className="community-sidebar-list">
            {communitiesState.items.map((item) => {
              const isCurrent = item.id === id;
              const isItemMuted = mutedCommunityIds.has(item.id);
              const itemUnread = isCurrent ? 0 : (communityUnreadCounts[item.id] ?? 0);
              return (
                <Link
                  key={item.id}
                  to={`/communities/${item.id}`}
                  className={`community-sidebar-item${isCurrent ? " active" : ""}`}
                  aria-current={isCurrent ? "page" : undefined}
                  onContextMenu={(event) => openContextMenu(event, item)}
                  onKeyDown={(event) => handleContextKeyDown(event, item)}
                >
                  <span className="community-sidebar-icon" aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span>
                  <span className="community-sidebar-name">{item.name}</span>
                  {isItemMuted && <BellOff size={13} className="community-sidebar-muted" aria-label="Muted" />}
                  {itemUnread > 0 && (
                    <span
                      className="community-sidebar-badge"
                      aria-label={`${itemUnread} unread`}
                    >
                      {itemUnread > 99 ? "99+" : itemUnread}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        ) : communitiesState.items ? (
          <p className="community-sidebar-status">No other communities yet.</p>
        ) : (
          <p className="community-sidebar-status">Loading communities…</p>
        )}
      </aside>

      <div className="community-page">
        <Link to="/communities" className="community-back"><ArrowLeft size={16} /> All communities</Link>
        <GlassCard
          className="community-detail-heading"
          onContextMenu={(event) =>
            openContextMenu(event, community, { canLeave: !!community.joinedAt })
          }
        >
          <div className="community-heading-main">
            <span className="community-eyebrow"><Users size={15} /> Community</span>
            <h1>{community.name}</h1>
            <p>{community.description || "A place to learn and share together."}</p>
            <small>{community.memberCount} members · Created {fmtDate(community.createdAt)}</small>
          </div>
          <div className="community-heading-actions">
            <div className="community-heading-buttons">
              {canWrite && (
                <Button
                  className={`sm community-mute-btn ${isCommunityMuted ? "is-muted" : ""}`}
                  variant="ghost"
                  onClick={() => toggleCommunityMute(community)}
                  loading={mutingCommunity}
                  disabled={!!working || mutingCommunity || leaving}
                  aria-pressed={isCommunityMuted}
                  icon={isCommunityMuted ? <BellOff size={16} /> : <Bell size={16} />}
                >
                  {isCommunityMuted ? "Muted" : "Mute"}
                </Button>
              )}
              {community.joinedAt && <Button className="sm" variant="ghost" onClick={() => requestLeave(community)} loading={leaving} disabled={!!working || leaving} icon={<DoorOpen size={16} />}>Leave</Button>}
            </div>
            {community.joinedAt && <span className="community-joined">Joined {fmtDate(community.joinedAt)}</span>}
          </div>
        </GlassCard>

        {actionError && <Alert>{actionError}</Alert>}

        <div className="community-tabs" role="tablist" aria-label="Community sections">
          <button type="button" role="tab" aria-selected={activeTab === "feed"} className={activeTab === "feed" ? "on" : ""} onClick={() => setActiveTab("feed")}><MessageSquare size={16} /> Feed</button>
          {canWrite && <button type="button" role="tab" aria-selected={activeTab === "create"} className={activeTab === "create" ? "on" : ""} onClick={() => setActiveTab("create")}><Plus size={16} /> Create</button>}
          <button type="button" role="tab" aria-selected={activeTab === "assignments"} className={activeTab === "assignments" ? "on" : ""} onClick={() => setActiveTab("assignments")}><ClipboardList size={16} /> Assignments</button>
          <button type="button" role="tab" aria-selected={activeTab === "members"} className={activeTab === "members" ? "on" : ""} onClick={() => setActiveTab("members")}><Users size={16} /> Members</button>
        </div>

        {activeTab === "feed" ? (
        <div className="community-layout">
          <section className="community-feed">
            {feedError && <Alert>{feedError}</Alert>}
            <div className="community-feed-heading">
              <h2>Community feed</h2>
              <select aria-label="Filter feed" className="community-select feed-filter" value={feedType} onChange={(e) => setFeedType(e.target.value)}>
                <option value="">All content</option>
                <option value="post">Posts</option>
                <option value="video">Videos</option>
                <option value="assignment">Assignments</option>
              </select>
            </div>

            {feed === null && feedLoading ? (
              <div className="grid"><div className="skel" /><div className="skel" /></div>
            ) : feed?.length ? (
              <>
                <div className="content-list">
                  {feed.map((item) => (
                    <ContentCard
                      key={item.id}
                      item={item}
                      currentUser={user}
                      onDelete={(contentItem) => setConfirmDeleteItem(contentItem)}
                      onUpdated={(updated) =>
                        setFeedState((current) =>
                          current.key === feedKey && current.items
                            ? { ...current, items: current.items.map((c) => (c.id === updated.id ? updated : c)) }
                            : current,
                        )
                      }
                      isMuted={mutedContentIds.has(item.id)}
                      busyMute={mutingContentId === item.id}
                      onToggleMute={toggleContentMute}
                    />
                  ))}
                </div>
                {feedCursor && <Button className="sm" variant="ghost" loading={feedLoading} onClick={loadMore}>Load more</Button>}
              </>
            ) : feed === null ? null : (
              <GlassCard className="empty">
                <MessageSquare size={34} />
                <h3>No content yet</h3>
                <p>When someone shares a post or lesson, it will appear here.</p>
              </GlassCard>
            )}
          </section>

          <aside className="community-aside">
            <GlassCard className="community-aside-card">
              <h2><Users size={19} /> About this community</h2>
              <p>{community.description || "A place to learn and share together."}</p>
              <button type="button" className="community-aside-link" onClick={() => setActiveTab("members")}>View {community.memberCount} members <ArrowLeft size={15} /></button>
            </GlassCard>
            {isTeacher && (
              <GlassCard className="community-aside-card">
                <h2><KeyRound size={19} /> Invite members</h2>
                <p>Create a code and share it with learners to let them join.</p>
                <form className="form" onSubmit={makeJoinCode}>
                  <Field label="Expires in (days)" type="number" min="1" max="90" value={codeOptions.expiresInDays} onChange={(e) => setCodeOptions((v) => ({ ...v, expiresInDays: e.target.value }))} required />
                  <Field label="Maximum uses (optional)" type="number" min="1" max="1000" value={codeOptions.maxUses} onChange={(e) => setCodeOptions((v) => ({ ...v, maxUses: e.target.value }))} placeholder="No limit" />
                  <Button className="sm" type="submit" loading={working === "code"} disabled={!!working} icon={<Plus size={16} />}>Generate code</Button>
                </form>
                {joinCode && (
                  <div className="join-code-result">
                    <span>Invite code</span>
                    <strong>{joinCode.code}</strong>
                    <small>Expires {fmtDate(joinCode.expiresAt)}{joinCode.maxUses ? ` · up to ${joinCode.maxUses} uses` : ""}</small>
                    <Button className="sm" variant="ghost" onClick={copyJoinCode} icon={<Copy size={15} />}>Copy code</Button>
                  </div>
                )}
              </GlassCard>
            )}
          </aside>
        </div>
      ) : activeTab === "create" && canWrite ? (
        <section className="community-create">
          <GlassCard className="community-composer">
            <h2>Share with your community</h2>
            <form className="form" onSubmit={publishPost}>
              <label className="community-select-label" htmlFor="post-type">Post type</label>
              <select id="post-type" className="community-select" value={postType} onChange={(e) => setPostType(e.target.value)}>
                <option value="general">General</option>
                <option value="doubt">Question / doubt</option>
                {isTeacher && <option value="announcement">Announcement</option>}
              </select>
              <Field label="Your post" as="textarea" rows={4} maxLength={5000} value={postBody} onChange={(e) => setPostBody(e.target.value)} placeholder="Share an update or ask a question..." required />
              <div className="community-form-footer">
                <small>{postBody.length}/5000</small>
                <Button className="sm" type="submit" loading={working === "post"} disabled={!!working || !postBody.trim()} icon={<Send size={16} />}>Post</Button>
              </div>
            </form>
            {isTeacher && (
              <form className="form video-form" onSubmit={publishVideo}>
                <h3><Video size={18} /> Publish a lesson video</h3>
                <Field label="Video title" value={video.title} onChange={(e) => setVideo((v) => ({ ...v, title: e.target.value }))} maxLength={200} required />
                <Field label="Description" as="textarea" rows={2} value={video.description} onChange={(e) => setVideo((v) => ({ ...v, description: e.target.value }))} maxLength={2000} />
                <label className="community-file">
                  <span>{video.file?.name || "Choose a video file"}</span>
                  <input ref={videoInputRef} type="file" accept="video/*" onChange={(e) => setVideo((v) => ({ ...v, file: e.target.files?.[0] || null }))} required />
                </label>
                <div className="community-form-footer">
                  <small>{working === "video" ? `Uploading ${uploadProgress}%` : "Video uploads securely to Cloudinary."}</small>
                  <Button className="sm" type="submit" loading={working === "video"} disabled={!!working || !video.title.trim() || !video.file} icon={<Video size={16} />}>Publish video</Button>
                </div>
              </form>
            )}
          </GlassCard>
        </section>
        ) : activeTab === "assignments" ? (
          <AssignmentsTab
            communityId={id}
            currentUser={user}
            isTeacher={isTeacher}
            mutedContentIds={mutedContentIds}
            mutingContentId={mutingContentId}
            onToggleMute={toggleContentMute}
            onDeleteAssignment={(contentItem) => setConfirmDeleteItem(contentItem)}
            deletedContentId={deletedContentId}
          />
        ) : (
        <section className="community-members">
          <GlassCard className="community-members-tools">
            <div>
              <h2>Members</h2>
              <p>Find people in this community.</p>
            </div>
            <form className="community-search" onSubmit={(event) => { event.preventDefault(); setMemberPage(1); setMemberQuery(memberSearch.trim()); }}>
              <Field label="Search members" value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} placeholder="Search by name" />
              <select aria-label="Filter by role" className="community-select" value={memberRole} onChange={(e) => { setMemberPage(1); setMemberRole(e.target.value); }}>
                <option value="">All roles</option>
                <option value="student">Students</option>
                <option value="teacher">Teachers</option>
                <option value="admin">Admins</option>
              </select>
              <Button type="submit" className="sm" variant="ghost">Search</Button>
            </form>
          </GlassCard>
          {membersError && <Alert>{membersError}</Alert>}
          {members === null && !membersError ? (
            <div className="grid"><div className="skel" /><div className="skel" /></div>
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
                  </GlassCard>
                ))}
              </div>
              <div className="community-pagination">
                <Button className="sm" variant="ghost" disabled={memberPage <= 1} onClick={() => setMemberPage((page) => page - 1)}>Previous</Button>
                <span>Page {memberPage} of {Math.max(1, Math.ceil(members.total / members.limit))}</span>
                <Button className="sm" variant="ghost" disabled={memberPage * members.limit >= members.total} onClick={() => setMemberPage((page) => page + 1)}>Next</Button>
              </div>
            </>
          ) : membersError ? null : (
            <GlassCard className="empty"><Users size={34} /><h3>No members found</h3><p>Try another search or role filter.</p></GlassCard>
          )}
        </section>
        )}
      </div>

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

      <ConfirmDialog
        open={!!confirmDeleteItem}
        title={`Delete this ${confirmDeleteItem?.type === "assignment" ? "assignment" : confirmDeleteItem?.type === "video" ? "video" : "post"}?`}
        confirmLabel="Yes, delete"
        busyLabel="Deleting…"
        busy={deletingContent}
        onCancel={() => !deletingContent && setConfirmDeleteItem(null)}
        onConfirm={confirmRemoveContent}
      >
        <p>Are you sure you want to delete this {confirmDeleteItem?.type === "assignment" ? "assignment" : confirmDeleteItem?.type === "video" ? "video" : "post"}? This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
