import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Check, CloudUpload, Film, LoaderCircle, Replace, Trash2, Video } from "lucide-react";
import { createCommunityVideo, getVideoUploadSignature, uploadVideoToCloudinary } from "../../api/content";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import Alert from "../ui/Alert";
import Select from "../ui/Select";
import celebrate from "./celebrate";

const fmtSize = (b) => (b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(2)} GB`);
const fmtDur = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "");
// "week_3-intro_to_limits.mp4" -> "Week 3 intro to limits"
const prettify = (name) => {
  const t = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};
const STEPS = ["Choose video", "Add details", "Publish"];

export function ProgressRing({ value, indeterminate }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  return (
    <div className={`cs-ring ${indeterminate ? "spin" : ""}`}>
      <svg viewBox="0 0 90 90" aria-hidden="true">
        <circle cx="45" cy="45" r={r} className="track" />
        <circle cx="45" cy="45" r={r} className="bar" strokeDasharray={c} strokeDashoffset={indeterminate ? c * 0.72 : c * (1 - value / 100)} />
      </svg>
      <b>{indeterminate ? <LoaderCircle size={22} className="cs-spin" /> : `${value}%`}</b>
    </div>
  );
}

export default function VideoComposer({ community, lessons, lessonId, setLessonId, onPublished }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [meta, setMeta] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | uploading | publishing
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [pageDrag, setPageDrag] = useState(false);
  const dragDepthRef = useRef(0);
  const busy = phase !== "idle";
  const others = Math.max(0, (community.memberCount ?? 1) - 1);

  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);

  const pick = useCallback((f) => {
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setError("Please choose a video file (MP4, MOV or WebM).");
      return;
    }
    setError("");
    setFile(f);
    setMeta(null);
    setUrl(URL.createObjectURL(f));
    setTitle((current) => current.trim() ? current : prettify(f.name));
  }, []);

  useEffect(() => {
    const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes("Files");
    const reset = () => {
      dragDepthRef.current = 0;
      setPageDrag(false);
    };
    const enter = (event) => {
      if (busy || !hasFiles(event)) return;
      event.preventDefault();
      dragDepthRef.current += 1;
      setPageDrag(true);
    };
    const over = (event) => {
      if (busy || !hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const leave = () => {
      if (busy) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setPageDrag(false);
    };
    const drop = (event) => {
      if (busy || !hasFiles(event)) return;
      event.preventDefault();
      reset();
      pick(event.dataTransfer.files?.[0]);
    };

    document.addEventListener("dragenter", enter);
    document.addEventListener("dragover", over);
    document.addEventListener("dragleave", leave);
    document.addEventListener("drop", drop);
    document.addEventListener("dragend", reset);
    window.addEventListener("blur", reset);
    return () => {
      document.removeEventListener("dragenter", enter);
      document.removeEventListener("dragover", over);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("drop", drop);
      document.removeEventListener("dragend", reset);
      window.removeEventListener("blur", reset);
    };
  }, [busy, pick]);
  const clear = () => {
    setFile(null);
    setUrl("");
    setMeta(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const step = !file ? 0 : !title.trim() ? 1 : 2;
  const canPublish = !!file && !!title.trim() && !!lessonId && !busy;

  const publish = async (e) => {
    e.preventDefault();
    if (!canPublish) return;
    setError("");
    setProgress(0);
    setPhase("uploading");
    try {
      const signature = await getVideoUploadSignature(community.id);
      const uploaded = await uploadVideoToCloudinary(file, signature, setProgress);
      setPhase("publishing");
      await createCommunityVideo(community.id, {
        title: title.trim(),
        description: description.trim(),
        videoUrl: uploaded.secure_url,
        lessonId,
      });
      toast.ok("Video published");
      celebrate();
      onPublished("video");
    } catch (err) {
      setError(msg(err));
      setPhase("idle");
    }
  };

  return (
    <>
    <form className="cs-video" onSubmit={publish}>
      <ol className="cs-steps" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} className={i < step ? "done" : i === step ? "now" : ""}>
            <span>{i < step ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="cs-grid cs-grid-video">
        <div className="glass cs-card cs-stage">
          <AnimatePresence mode="wait" initial={false}>
            {!file ? (
              <motion.label
                key="drop"
                className={`cs-drop ${drag ? "drag" : ""}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
              >
                <span className="cs-drop-icon"><CloudUpload size={38} /></span>
                <b>{drag ? "Drop to upload" : "Drag your video here"}</b>
                <span>or <u>browse your files</u></span>
                <small><Film size={13} /> MP4, MOV or WebM</small>
                <input ref={inputRef} type="file" accept="video/*" onChange={(e) => pick(e.target.files?.[0])} />
              </motion.label>
            ) : (
              <motion.div key="player" className="cs-player-wrap" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <div className="cs-player">
                  <video src={url} controls playsInline preload="metadata" onLoadedMetadata={(e) => setMeta({ d: e.currentTarget.duration, w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })} />
                  {busy && (
                    <div className="cs-uploading">
                      <ProgressRing value={progress} indeterminate={phase === "publishing" || progress === 0} />
                      <b>{phase === "publishing" ? "Publishing your lesson…" : "Uploading securely…"}</b>
                      <small>Keep this page open until it finishes</small>
                    </div>
                  )}
                </div>
                <div className="cs-file">
                  <span className="cs-file-icon"><Video size={18} /></span>
                  <div className="cs-file-meta">
                    <b title={file.name}>{file.name}</b>
                    <small>
                      {fmtSize(file.size)}
                      {meta?.d ? ` · ${fmtDur(meta.d)}` : ""}
                      {meta?.h ? ` · ${meta.h}p` : ""}
                    </small>
                  </div>
                  <button type="button" className="cs-icon-btn" onClick={() => inputRef.current?.click()} disabled={busy} title="Choose a different video" aria-label="Replace video"><Replace size={16} /></button>
                  <button type="button" className="cs-icon-btn danger" onClick={clear} disabled={busy} title="Remove video" aria-label="Remove video"><Trash2 size={16} /></button>
                  <input ref={inputRef} type="file" accept="video/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="glass cs-card cs-details">
          <div className="cs-field">
            <label htmlFor="cs-video-lesson">Lesson <span aria-hidden="true">*</span></label>
            <Select
              id="cs-video-lesson"
              value={lessonId}
              onChange={setLessonId}
              disabled={busy || !lessons.length}
              options={[
                { value: "", label: "Choose a lesson", muted: true },
                ...lessons.map((lesson) => ({
                  value: lesson.id,
                  label: `${lesson.position}. ${lesson.title}`,
                })),
              ]}
            />
            {!lessons.length && <small>No lessons yet — create one in the New lesson tile.</small>}
          </div>
          <div className="cs-field">
            <label htmlFor="cs-video-title">Title <span aria-hidden="true">*</span></label>
            <input id="cs-video-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Limits and continuity — lecture 3" disabled={busy} required />
            <small>{title.length}/200</small>
          </div>
          <div className="cs-field">
            <label htmlFor="cs-video-desc">Description</label>
            <textarea id="cs-video-desc" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="What will students learn? Add chapter notes or things to prepare." disabled={busy} />
            <small>{description.length}/2000</small>
          </div>

          {error && <Alert>{error}</Alert>}

          <div className="cs-actions stack">
            <span className="cs-notify"><Bell size={15} /> Notifies {others} member{others === 1 ? "" : "s"}</span>
            <button type="submit" className="cs-publish" disabled={!canPublish}>
              {busy ? <LoaderCircle size={17} className="cs-spin" /> : <CloudUpload size={17} />}
              {phase === "uploading" ? `Uploading ${progress}%` : phase === "publishing" ? "Publishing…" : "Publish video"}
            </button>
          </div>
        </div>
      </div>
    </form>

    <AnimatePresence>
      {pageDrag && (
        <motion.div
          className="cs-page-drop"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <motion.div
            className="cs-page-drop-card"
            initial={{ scale: 0.82, y: 18 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 10 }}
            transition={{ type: "spring", stiffness: 360, damping: 25 }}
          >
            <span className="cs-page-drop-orbit" aria-hidden="true" />
            <motion.span
              className="cs-page-drop-icon"
              animate={{ y: [0, -9, 0], rotate: [0, -4, 4, 0] }}
              transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
            >
              <CloudUpload size={44} />
            </motion.span>
            <span className="cs-page-drop-spark cs-page-drop-spark-a" aria-hidden="true">✦</span>
            <span className="cs-page-drop-spark cs-page-drop-spark-b" aria-hidden="true">✦</span>
            <b>Drop your video anywhere</b>
            <small>Release to add it to this lesson</small>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
