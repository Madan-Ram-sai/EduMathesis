import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { deleteCommunityVideo, deleteContent, getContent } from "../api/content";
import { listMutedContent, muteContent, unmuteContent } from "../api/notifications";
import { msg } from "../api/http";
import GlassCard from "../components/ui/GlassCard";
import SkeletonCard from "../components/ui/Skeleton";
import Alert from "../components/ui/Alert";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import ContentCard from "../components/community/ContentCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { cachedContent, rememberContent } from "../utils/watchCache";
import VideoWatch from "./VideoWatch";
import PostPage from "./PostPage";

// /content/:id  ->  video: watch page, post: discussion page, assignment / note: the card.
export default function ContentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  // start from the cache (e.g. a sibling video of a lesson already loaded), then refresh from the server
  const [state, setState] = useState(() => ({ content: cachedContent(id), error: "" }));
  const [mutedIds, setMutedIds] = useState(() => new Set());
  const [busyMute, setBusyMute] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    getContent(id)
      .then((item) => active && setState({ content: rememberContent(item), error: "" }))
      .catch((e) => active && setState((s) => (s.content ? s : { content: null, error: msg(e) })));
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    listMutedContent()
      .then((res) => active && setMutedIds(new Set(res.contentIds || [])))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const { content, error } = state;
  const isMuted = content ? mutedIds.has(content.id) : false;

  const toggleMute = async () => {
    if (busyMute || !content) return;
    setBusyMute(true);
    try {
      if (isMuted) {
        await unmuteContent(content.id);
        setMutedIds((prev) => {
          const next = new Set(prev);
          next.delete(content.id);
          return next;
        });
        toast.ok("Notifications unmuted for this item");
      } else {
        await muteContent(content.id);
        setMutedIds((prev) => new Set(prev).add(content.id));
        toast.ok("Notifications muted for this item");
      }
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setBusyMute(false);
    }
  };

  const backTo = content?.lessonId
    ? `/communities/${content.communityId}?tab=lessons&lesson=${content.lessonId}`
    : content ? `/communities/${content.communityId}` : "/communities";

  const remove = async () => {
    setDeleting(true);
    try {
      if (content.type === "video") {
        await deleteCommunityVideo(content.communityId, content.id);
      } else {
        await deleteContent(content.id);
      }
      toast.ok("Deleted");
      navigate(backTo, { replace: true });
    } catch (e) {
      toast.err(msg(e));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (error) {
    return (
      <GlassCard className="panel">
        <Alert>{error}</Alert>
        <Link className="soft" to="/communities">Back to communities</Link>
      </GlassCard>
    );
  }
  if (!content) return <SkeletonCard variant="content" />;

  const shared = {
    content,
    user,
    isMuted,
    busyMute,
    onToggleMute: toggleMute,
    onDelete: () => setConfirmDelete(true),
  };

  return (
    <>
      {content.type === "video" ? (
        <VideoWatch {...shared} />
      ) : content.type === "post" ? (
        <PostPage {...shared} />
      ) : (
        <div className="content-detail">
          <Link to={`/communities/${content.communityId}`} className="community-back"><ArrowLeft size={16} /> Back to community</Link>
          <ContentCard
            item={content}
            currentUser={user}
            showDetailsLink={false}
            isMuted={isMuted}
            busyMute={busyMute}
            onToggleMute={toggleMute}
            onUpdated={(updated) => setState({ content: rememberContent(updated), error: "" })}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={content.type === "video" ? "Delete this video?" : "Delete this post?"}
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      >
        It will disappear for everyone, together with all its comments. This can't be undone.
      </ConfirmDialog>
    </>
  );
}
