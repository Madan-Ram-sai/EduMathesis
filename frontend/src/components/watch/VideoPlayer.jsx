import { useEffect, useState } from "react";
import { Play, X } from "lucide-react";
import { videoThumb } from "../../utils/media";

const COUNTDOWN = 6; // seconds before the next lecture starts by itself

// Video with a YouTube-style "Up next" countdown when it finishes.
// Mount it with key={videoId} so the state resets for every video.
export default function VideoPlayer({ src, poster, videoRef, next, onPlayNext, autoPlay = false, onContextMenu }) {
  const [ended, setEnded] = useState(false);
  const [left, setLeft] = useState(COUNTDOWN);
  const [thumbBroken, setThumbBroken] = useState(false);
  const showNext = ended && !!next;

  useEffect(() => {
    if (!showNext) return undefined;
    const timer = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(timer);
  }, [showNext]);

  useEffect(() => {
    if (showNext && left <= 0) onPlayNext();
  }, [showNext, left, onPlayNext]);

  const cancel = () => {
    setEnded(false);
    setLeft(COUNTDOWN);
  };
  const r = 26;
  const c = 2 * Math.PI * r;

  return (
    <div className="wt-player" onContextMenu={onContextMenu}>
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        controls
        playsInline
        autoPlay={autoPlay}
        preload="metadata"
        onPlay={() => setEnded(false)}
        onEnded={() => {
          setLeft(COUNTDOWN);
          setEnded(true);
        }}
      >
        Your browser does not support video playback.
      </video>

      {showNext && (
        <div className="wt-next" role="dialog" aria-label="Up next">
          <div className="wt-next-card">
            <small>Up next</small>
            <div className="wt-next-row">
              <span className="wt-next-thumb">
                {videoThumb(next.videoUrl, next.thumbnailUrl) && !thumbBroken ? (
                  <img src={videoThumb(next.videoUrl, next.thumbnailUrl)} alt="" onError={() => setThumbBroken(true)} />
                ) : (
                  <Play size={22} />
                )}
              </span>
              <b>{next.title}</b>
            </div>
            <div className="wt-next-actions">
              <span className="wt-ring" aria-label={`Starting in ${Math.max(left, 0)} seconds`}>
                <svg viewBox="0 0 60 60" aria-hidden="true">
                  <circle cx="30" cy="30" r={r} className="track" />
                  <circle cx="30" cy="30" r={r} className="bar" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(left, 0) / COUNTDOWN)} />
                </svg>
                <b>{Math.max(left, 0)}</b>
              </span>
              <button type="button" className="wt-next-play" onClick={onPlayNext}><Play size={16} fill="currentColor" /> Play now</button>
              <button type="button" className="wt-next-cancel" onClick={cancel}><X size={16} /> Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
