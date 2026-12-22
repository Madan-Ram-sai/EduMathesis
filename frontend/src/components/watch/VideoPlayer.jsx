import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { videoThumb } from "../../utils/media";

const COUNTDOWN = 6; // seconds before the next lecture starts by itself
const SKIP_SECONDS = 10;
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const CONTROLS_TIMEOUT = 2800;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const fmtTime = (seconds) => {
  const value = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(value / 3600);
  const m = Math.floor((value % 3600) / 60);
  const s = value % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
};

const bufferedPercent = (video) => {
  if (!video || !Number.isFinite(video.duration) || video.duration <= 0 || !video.buffered.length) return 0;
  try {
    return clamp((video.buffered.end(video.buffered.length - 1) / video.duration) * 100, 0, 100);
  } catch {
    return 0;
  }
};

// Custom player controls + a YouTube-style "Up next" countdown when the video finishes.
// Mount it with key={videoId} so the state resets for every video.
export default function VideoPlayer({ src, poster, videoRef, next, onPlayNext, autoPlay = false, onContextMenu }) {
  const playerRef = useRef(null);
  const settingsRef = useRef(null);
  const idleTimer = useRef(null);
  const clickTimer = useRef(null);

  const [ended, setEnded] = useState(false);
  const [left, setLeft] = useState(COUNTDOWN);
  const [thumbBroken, setThumbBroken] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [scrub, setScrub] = useState(null);
  const [hover, setHover] = useState(null);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pip, setPip] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const showNext = ended && !!next;
  const displayTime = scrub ?? currentTime;
  const progress = duration > 0 ? clamp((displayTime / duration) * 100, 0, 100) : 0;
  const controlsHidden = !controlsVisible && playing && scrub === null && !settingsOpen && !error;

  useEffect(() => {
    if (!showNext) return undefined;
    const timer = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(timer);
  }, [showNext]);

  useEffect(() => {
    if (showNext && left <= 0) onPlayNext();
  }, [showNext, left, onPlayNext]);

  // Auto-hide controls while playing; paused / settings / scrubbing states keep them visible.
  useEffect(() => {
    clearTimeout(idleTimer.current);
    if (!playing || settingsOpen || scrub !== null || error) return undefined;
    idleTimer.current = setTimeout(() => setControlsVisible(false), CONTROLS_TIMEOUT);
    return () => clearTimeout(idleTimer.current);
  }, [playing, settingsOpen, scrub, error]);

  useEffect(() => () => {
    clearTimeout(idleTimer.current);
    clearTimeout(clickTimer.current);
  }, []);

  useEffect(() => {
    if (!settingsOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!settingsRef.current?.contains(event.target)) setSettingsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [settingsOpen]);

  useEffect(() => {
    const video = videoRef?.current;
    const syncFullscreen = () => setFullscreen(!!(document.fullscreenElement || document.webkitFullscreenElement));
    const enterPip = () => setPip(true);
    const leavePip = () => setPip(false);

    setPipSupported(Boolean(document.pictureInPictureEnabled && video && typeof video.requestPictureInPicture === "function"));
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
    video?.addEventListener("enterpictureinpicture", enterPip);
    video?.addEventListener("leavepictureinpicture", leavePip);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("webkitfullscreenchange", syncFullscreen);
      video?.removeEventListener("enterpictureinpicture", enterPip);
      video?.removeEventListener("leavepictureinpicture", leavePip);
    };
  }, [videoRef]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(idleTimer.current);
    if (playing && !settingsOpen && scrub === null) {
      idleTimer.current = setTimeout(() => setControlsVisible(false), CONTROLS_TIMEOUT);
    }
  }, [playing, settingsOpen, scrub]);

  const togglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) {
        video.currentTime = 0;
        setCurrentTime(0);
        setEnded(false);
      }
      try {
        await video.play();
      } catch {
        // Autoplay or codec rejection: keep the play overlay visible.
      }
    } else {
      video.pause();
    }
  }, [videoRef]);

  const seekTo = useCallback((seconds) => {
    const video = videoRef.current;
    if (!video) return;
    const max = Number.isFinite(video.duration) ? video.duration : seconds;
    const target = clamp(seconds, 0, Math.max(0, max));
    video.currentTime = target;
    setCurrentTime(target);
    if (target < (video.duration || Infinity)) setEnded(false);
  }, [videoRef]);

  const skip = useCallback((delta) => {
    const video = videoRef.current;
    if (!video) return;
    seekTo((Number.isFinite(video.currentTime) ? video.currentTime : 0) + delta);
  }, [videoRef, seekTo]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 0.5;
  }, [videoRef]);

  const changeVolume = (value) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = value;
    video.muted = value === 0;
  };

  const changeRate = (value) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = value;
    setRate(value);
  };

  const toggleLoop = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextLoop = !loop;
    video.loop = nextLoop;
    setLoop(nextLoop);
  };

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      // Picture-in-picture may be blocked by the browser.
    }
  };

  const toggleFullscreen = useCallback(async () => {
    const player = playerRef.current;
    const video = videoRef.current;
    if (!player) return;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else document.webkitExitFullscreen?.();
      } else if (player.requestFullscreen) {
        await player.requestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } catch {
      // Fullscreen can be rejected by the browser or blocked by an iframe.
    }
  }, [videoRef]);

  const cancel = () => {
    setEnded(false);
    setLeft(COUNTDOWN);
  };

  const retry = () => {
    const video = videoRef.current;
    if (!video) return;
    setError(false);
    video.load();
  };

  const syncMeta = (event) => {
    const video = event.currentTarget;
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    setCurrentTime(Number.isFinite(video.currentTime) ? video.currentTime : 0);
    setBuffered(bufferedPercent(video));
  };

  const commitSeek = (value) => {
    if (Number.isFinite(value)) seekTo(value);
    setScrub(null);
  };

  const handleVideoClick = () => {
    playerRef.current?.focus({ preventScroll: true });
    clearTimeout(clickTimer.current);
    clickTimer.current = setTimeout(togglePlay, 180);
  };

  const handleVideoDoubleClick = () => {
    clearTimeout(clickTimer.current);
    toggleFullscreen();
  };

  const handleKeyDown = (event) => {
    const target = event.target;
    if (target?.closest?.("input, textarea, select, [contenteditable='true']")) return;
    const key = event.key;

    if (key === "Escape" && settingsOpen) {
      event.preventDefault();
      setSettingsOpen(false);
      return;
    }
    if ((key === " " || key === "Enter") && target?.closest?.("button, a")) return;

    const lower = key.toLowerCase();
    if (key === " " || lower === "k") {
      event.preventDefault();
      togglePlay();
    } else if (key === "ArrowLeft") {
      event.preventDefault();
      skip(-5);
    } else if (key === "ArrowRight") {
      event.preventDefault();
      skip(5);
    } else if (lower === "j") {
      event.preventDefault();
      skip(-SKIP_SECONDS);
    } else if (lower === "l") {
      event.preventDefault();
      skip(SKIP_SECONDS);
    } else if (lower === "m") {
      event.preventDefault();
      toggleMute();
    } else if (lower === "f") {
      event.preventDefault();
      toggleFullscreen();
    } else if (key === "Home") {
      event.preventDefault();
      seekTo(0);
    } else if (key === "End") {
      event.preventDefault();
      if (duration > 0) seekTo(duration);
    } else if (/^[0-9]$/.test(key) && duration > 0) {
      event.preventDefault();
      seekTo((Number(key) / 10) * duration);
    }
  };

  const handleSeekHover = (event) => {
    if (!duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const pct = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    setHover({ pct, time: pct * duration });
  };

  const volumeLevel = muted ? 0 : volume;
  const r = 26;
  const c = 2 * Math.PI * r;

  return (
    <div
      ref={playerRef}
      className={`wt-player ${controlsHidden ? "controls-hidden" : ""}`}
      onContextMenu={(event) => {
        setSettingsOpen(false);
        onContextMenu?.(event);
      }}
      onPointerMove={revealControls}
      onPointerDown={revealControls}
      onFocusCapture={revealControls}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="region"
      aria-label="Video player"
    >
      <video
        ref={videoRef}
        className="wt-video"
        src={src}
        poster={poster || undefined}
        playsInline
        autoPlay={autoPlay}
        preload="metadata"
        onClick={handleVideoClick}
        onDoubleClick={handleVideoDoubleClick}
        onLoadedMetadata={syncMeta}
        onDurationChange={syncMeta}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;
          if (scrub === null) setCurrentTime(Number.isFinite(video.currentTime) ? video.currentTime : 0);
          setBuffered(bufferedPercent(video));
        }}
        onProgress={(event) => setBuffered(bufferedPercent(event.currentTarget))}
        onPlay={() => {
          setEnded(false);
          setPlaying(true);
          setError(false);
          setControlsVisible(true);
        }}
        onPause={() => setPlaying(false)}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => {
          setWaiting(false);
          setPlaying(true);
        }}
        onCanPlay={() => setWaiting(false)}
        onVolumeChange={(event) => {
          const video = event.currentTarget;
          setVolume(video.volume);
          setMuted(video.muted);
        }}
        onRateChange={(event) => setRate(event.currentTarget.playbackRate)}
        onEnded={() => {
          setPlaying(false);
          setLeft(COUNTDOWN);
          setEnded(true);
        }}
        onError={() => {
          setError(true);
          setWaiting(false);
          setPlaying(false);
        }}
      >
        Your browser does not support video playback.
      </video>

      <div className="wtp-vignette" aria-hidden="true" />

      {waiting && !error && !showNext && (
        <div className="wtp-loader" role="status" aria-label="Loading video">
          <LoaderCircle size={42} />
        </div>
      )}

      {!playing && !waiting && !error && !showNext && (
        <button type="button" className="wtp-center-play" onClick={togglePlay} aria-label="Play video" title="Play (Space)">
          <Play size={32} fill="currentColor" />
        </button>
      )}

      {error && (
        <div className="wtp-error" role="alert">
          <b>Couldn&apos;t load this video</b>
          <p>Check your connection or try again.</p>
          <button type="button" onClick={retry}>Try again</button>
        </div>
      )}

      <div className={`wtp-controls ${controlsHidden ? "is-hidden" : ""}`} aria-hidden={controlsHidden}>
        <div
          className="wtp-seek-wrap"
          onPointerMove={handleSeekHover}
          onPointerLeave={() => setHover(null)}
        >
          {hover && scrub === null && (
            <span className="wtp-seek-tip" style={{ left: `${hover.pct * 100}%` }}>{fmtTime(hover.time)}</span>
          )}
          <div className="wtp-seek-track" aria-hidden="true">
            <span className="wtp-seek-buffer" style={{ width: `${buffered}%` }} />
            <span className="wtp-seek-played" style={{ width: `${progress}%` }} />
          </div>
          <input
            type="range"
            className="wtp-seek"
            min="0"
            max={duration || 0}
            step="0.1"
            value={clamp(displayTime, 0, duration || 0)}
            onChange={(event) => setScrub(Number(event.target.value))}
            onPointerUp={(event) => commitSeek(Number(event.currentTarget.value))}
            onKeyUp={(event) => commitSeek(Number(event.currentTarget.value))}
            onBlur={(event) => {
              if (scrub !== null) commitSeek(Number(event.currentTarget.value));
            }}
            aria-label="Seek video"
            aria-valuetext={`${fmtTime(displayTime)} of ${fmtTime(duration)}`}
            disabled={!duration}
          />
        </div>

        <div className="wtp-bar">
          <div className="wtp-group">
            <button
              type="button"
              className="wtp-btn wtp-play"
              onClick={togglePlay}
              aria-label={playing ? "Pause" : "Play"}
              title={playing ? "Pause (Space)" : "Play (Space)"}
            >
              {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
            </button>
            <button
              type="button"
              className="wtp-btn"
              onClick={() => skip(-SKIP_SECONDS)}
              aria-label={`Back ${SKIP_SECONDS} seconds`}
              title={`Back ${SKIP_SECONDS}s (J)`}
            >
              <span className="wtp-skip"><RotateCcw size={19} /><b>{SKIP_SECONDS}</b></span>
            </button>
            <button
              type="button"
              className="wtp-btn"
              onClick={() => skip(SKIP_SECONDS)}
              aria-label={`Forward ${SKIP_SECONDS} seconds`}
              title={`Forward ${SKIP_SECONDS}s (L)`}
            >
              <span className="wtp-skip"><RotateCw size={19} /><b>{SKIP_SECONDS}</b></span>
            </button>

            <div className="wtp-volume">
              <button
                type="button"
                className="wtp-btn"
                onClick={toggleMute}
                aria-label={volumeLevel === 0 ? "Unmute" : "Mute"}
                title={volumeLevel === 0 ? "Unmute (M)" : "Mute (M)"}
              >
                {volumeLevel === 0 ? <VolumeX size={19} /> : <Volume2 size={19} />}
              </button>
              <input
                type="range"
                className="wtp-vol"
                min="0"
                max="1"
                step="0.05"
                value={volumeLevel}
                onChange={(event) => changeVolume(Number(event.target.value))}
                style={{ "--vol": `${volumeLevel * 100}%` }}
                aria-label="Volume"
              />
            </div>

            <span className="wtp-time">
              <b>{fmtTime(displayTime)}</b>
              <i>/</i>
              {fmtTime(duration)}
            </span>
          </div>

          <div className="wtp-group">
            <div className="wtp-settings-wrap" ref={settingsRef}>
              <button
                type="button"
                className={`wtp-btn ${settingsOpen ? "is-active" : ""}`}
                onClick={() => setSettingsOpen((open) => !open)}
                aria-label="Playback settings"
                aria-haspopup="true"
                aria-expanded={settingsOpen}
                title={`Playback settings${rate !== 1 ? ` (${rate}×)` : ""}`}
              >
                <Settings size={18} />
                {rate !== 1 && <em className="wtp-rate">{rate}×</em>}
              </button>
              {settingsOpen && (
                <div className="wtp-settings" role="group" aria-label="Playback settings">
                  <small>Playback speed</small>
                  <div className="wtp-speeds">
                    {SPEEDS.map((speed) => (
                      <button
                        key={speed}
                        type="button"
                        className={rate === speed ? "on" : ""}
                        aria-pressed={rate === speed}
                        onClick={() => changeRate(speed)}
                      >
                        {speed}×
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={`wtp-setting-row ${loop ? "on" : ""}`}
                    aria-pressed={loop}
                    onClick={toggleLoop}
                  >
                    <span>Loop video</span>
                    {loop && <Check size={15} />}
                  </button>
                </div>
              )}
            </div>

            {pipSupported && (
              <button
                type="button"
                className="wtp-btn"
                onClick={togglePip}
                aria-label={pip ? "Exit picture-in-picture" : "Picture-in-picture"}
                title={pip ? "Exit picture-in-picture" : "Picture-in-picture"}
              >
                <PictureInPicture2 size={18} />
              </button>
            )}

            <button
              type="button"
              className="wtp-btn"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
              title={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
            >
              {fullscreen ? <Minimize size={19} /> : <Maximize size={19} />}
            </button>
          </div>
        </div>
      </div>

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
