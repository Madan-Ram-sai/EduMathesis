import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Play } from "lucide-react";
import { videoThumb } from "../../utils/media";

function Thumb({ item }) {
  const [broken, setBroken] = useState(false);
  const src = videoThumb(item.videoUrl, item.thumbnailUrl);
  if (src && !broken) return <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />;
  if (!src && item.videoUrl) return <video src={`${item.videoUrl}#t=0.6`} muted playsInline preload="metadata" aria-hidden="true" />;
  return <span className="pl-thumb-empty"><Play size={20} /></span>;
}

// "In this lesson" list on the right of the video page.
export default function Playlist({ heading, title, number, items, activeId, loading, error, notesCount, onShowNotes }) {
  const index = items.findIndex((item) => item.id === activeId);
  const progress = items.length && index >= 0 ? ((index + 1) / items.length) * 100 : 0;

  return (
    <section className="glass pl" aria-label={heading}>
      <header className="pl-head">
        {number ? <span className="pl-num">{number}</span> : null}
        <div>
          <small>{heading}</small>
          <h2>{title}</h2>
        </div>
      </header>
      {!loading && items.length > 0 && (
        <div className="pl-progress" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
          <small>{index >= 0 ? `${index + 1} of ${items.length}` : `${items.length}`} videos</small>
        </div>
      )}

      {loading && (
        <ul className="pl-list" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="pl-skel"><span /><i /></li>
          ))}
        </ul>
      )}
      {error && <p className="pl-note">{error}</p>}
      {!loading && !error && !items.length && <p className="pl-note">No other videos yet.</p>}

      {!loading && items.length > 0 && (
        <ol className="pl-list">
          {items.map((item, i) => {
            const active = item.id === activeId;
            return (
              <li key={item.id}>
                <Link to={`/content/${item.id}`} className={`pl-item ${active ? "active" : ""}`} aria-current={active ? "true" : undefined}>
                  <span className="pl-index">
                    {active ? <span className="pl-eq" aria-hidden="true"><i /><i /><i /></span> : i + 1}
                  </span>
                  <span className="pl-thumb"><Thumb item={item} /></span>
                  <span className="pl-copy">
                    <b>{item.title}</b>
                    <small>{active ? "Now playing" : i === index + 1 ? "Up next" : item.author?.name}</small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      {onShowNotes && (
        <button type="button" className="pl-notes" onClick={onShowNotes}>
          <FileText size={16} />
          <span>PDF notes for this lesson</span>
          <b>{notesCount}</b>
        </button>
      )}
    </section>
  );
}
