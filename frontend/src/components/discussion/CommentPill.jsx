import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import "../../styles/watch.css";

// Small "💬 12" chip for feed cards. Opens the item's page (video or post), where the comments are.
export default function CommentPill({ item }) {
  const n = item.commentCount ?? 0;
  return (
    <Link
      to={`/content/${item.id}`}
      className="cm-pill"
      aria-label={`${n} ${n === 1 ? "comment" : "comments"}`}
      onClick={(event) => event.stopPropagation()}
    >
      <MessageCircle size={15} /> {n}
    </Link>
  );
}
