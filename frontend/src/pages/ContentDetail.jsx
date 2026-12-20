import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getContent } from "../api/content";
import { listMutedContent, muteContent, unmuteContent } from "../api/notifications";
import { msg } from "../api/http";
import GlassCard from "../components/ui/GlassCard";
import Alert from "../components/ui/Alert";
import ContentCard from "../components/community/ContentCard";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function ContentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [contentState, setContentState] = useState({ id: null, content: null, error: "" });
  const [mutedIds, setMutedIds] = useState(() => new Set());
  const [busyMute, setBusyMute] = useState(false);

  useEffect(() => {
    let active = true;
    getContent(id)
      .then((item) => active && setContentState({ id, content: item, error: "" }))
      .catch((e) => active && setContentState({ id, content: null, error: msg(e) }));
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
  }, [id]);

  const currentState = contentState.id === id ? contentState : null;
  const content = currentState?.content ?? null;
  const error = currentState?.error || "";
  const isMuted = mutedIds.has(id);

  const handleToggleMute = async () => {
    if (busyMute) return;
    setBusyMute(true);
    try {
      if (isMuted) {
        await unmuteContent(id);
        setMutedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        toast.ok("Notifications unmuted for this item");
      } else {
        await muteContent(id);
        setMutedIds((prev) => new Set(prev).add(id));
        toast.ok("Notifications muted for this item");
      }
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setBusyMute(false);
    }
  };

  if (error) return <GlassCard className="panel"><Alert>{error}</Alert><Link className="soft" to="/communities">Back to communities</Link></GlassCard>;
  if (!content) return <div className="skel" />;

  return (
    <div className="content-detail">
      <Link to={`/communities/${content.communityId}`} className="community-back"><ArrowLeft size={16} /> Back to community</Link>
      <ContentCard
        item={content}
        currentUser={user}
        showDetailsLink={false}
        isMuted={isMuted}
        busyMute={busyMute}
        onToggleMute={handleToggleMute}
        onUpdated={(updated) => setContentState({ id, content: updated, error: "" })}
      />
    </div>
  );
}
