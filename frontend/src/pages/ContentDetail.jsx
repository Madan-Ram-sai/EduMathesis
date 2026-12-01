import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getContent } from "../api/content";
import { msg } from "../api/http";
import GlassCard from "../components/ui/GlassCard";
import Alert from "../components/ui/Alert";
import ContentCard from "../components/community/ContentCard";
import { useAuth } from "../context/AuthContext";

export default function ContentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [contentState, setContentState] = useState({ id: null, content: null, error: "" });

  useEffect(() => {
    let active = true;
    getContent(id)
      .then((item) => active && setContentState({ id, content: item, error: "" }))
      .catch((e) => active && setContentState({ id, content: null, error: msg(e) }));
    return () => {
      active = false;
    };
  }, [id]);

  const currentState = contentState.id === id ? contentState : null;
  const content = currentState?.content ?? null;
  const error = currentState?.error || "";

  if (error) return <GlassCard className="panel"><Alert>{error}</Alert><Link className="soft" to="/communities">Back to communities</Link></GlassCard>;
  if (!content) return <div className="skel" />;

  return (
    <div className="content-detail">
      <Link to={`/communities/${content.communityId}`} className="community-back"><ArrowLeft size={16} /> Back to community</Link>
      <ContentCard item={content} currentUser={user} showDetailsLink={false} />
    </div>
  );
}
