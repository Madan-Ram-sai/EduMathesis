import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Check, CloudUpload, FileText, LoaderCircle, Replace, Trash2 } from "lucide-react";
import { createCommunityNote, getNoteUploadSignature, uploadFileToCloudinary } from "../../api/content";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import Alert from "../ui/Alert";
import Select from "../ui/Select";
import celebrate from "./celebrate";

const STEPS = ["Choose PDF", "Add details", "Publish"];
const fmtSize = (bytes) =>
  bytes < 1048576
    ? `${(bytes / 1024).toFixed(0)} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`;
const prettify = (name) => {
  const text = name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
};

export default function NoteComposer({ community, lessons, lessonId, setLessonId, onPublished }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoId, setVideoId] = useState("");
  const [phase, setPhase] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [pageDrag, setPageDrag] = useState(false);
  const busy = phase !== "idle";
  const others = Math.max(0, (community.memberCount ?? 1) - 1);
  const lessonVideos = useMemo(
    () =>
      lessons.find((lesson) => lesson.id === lessonId)?.resources.filter((item) => item.type === "video") ?? [],
    [lessonId, lessons],
  );

  const pick = useCallback((picked) => {
    if (!picked) return;
    const isPdf = picked.type === "application/pdf" || /\.pdf$/i.test(picked.name);
    if (!isPdf) {
      setError("Please choose a PDF file.");
      return;
    }
    setError("");
    setFile(picked);
    setTitle((current) => current.trim() ? current : prettify(picked.name));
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
    if (inputRef.current) inputRef.current.value = "";
  };

  const step = !file ? 0 : !title.trim() ? 1 : 2;
  const effectiveVideoId = lessonVideos.some((video) => video.id === videoId)
    ? videoId
    : lessonVideos[0]?.id || "";
  const canPublish = !!file && !!title.trim() && !!lessonId && !!effectiveVideoId && !busy;

  const publish = async (event) => {
    event.preventDefault();
    if (!canPublish) return;
    setError("");
    setProgress(0);
    setPhase("uploading");
    try {
      const signature = await getNoteUploadSignature(community.id);
      const uploaded = await uploadFileToCloudinary(file, signature, setProgress);
      setPhase("publishing");
      await createCommunityNote(community.id, {
        title: title.trim(),
        description: description.trim(),
        fileUrl: uploaded.secure_url,
        lessonId,
        videoId: effectiveVideoId,
      });
      toast.ok("Lesson note published");
      celebrate();
      onPublished("note");
    } catch (err) {
      setError(msg(err));
      setPhase("idle");
    }
  };

  return (
    <>
      <form className="cs-video" onSubmit={publish}>
        <ol className="cs-steps" aria-label="Progress">
          {STEPS.map((label, index) => (
            <li key={label} className={index < step ? "done" : index === step ? "now" : ""}>
              <span>{index < step ? <Check size={13} strokeWidth={3} /> : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        <div className="cs-grid cs-grid-video">
          <div className="glass cs-card cs-stage">
            {!file ? (
              <label
                className={`cs-drop ${drag ? "drag" : ""}`}
                onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setDrag(false);
                  pick(event.dataTransfer.files?.[0]);
                }}
              >
                <span className="cs-drop-icon"><CloudUpload size={38} /></span>
                <b>{drag ? "Drop your PDF" : "Drag your PDF here"}</b>
                <span>or <u>browse your files</u></span>
                <small><FileText size={13} /> PDF files</small>
                <input ref={inputRef} type="file" accept="application/pdf,.pdf" onChange={(event) => pick(event.target.files?.[0])} />
              </label>
            ) : (
              <div className="cs-note-preview">
                <span className="cs-note-preview-icon"><FileText size={48} /></span>
                <b>{file.name}</b>
                <small>{fmtSize(file.size)} · PDF</small>
                <div className="cs-file">
                  <span className="cs-file-icon"><FileText size={18} /></span>
                  <div className="cs-file-meta">
                    <b title={file.name}>{file.name}</b>
                    <small>{fmtSize(file.size)} · PDF</small>
                  </div>
                  <button type="button" className="cs-icon-btn" onClick={() => inputRef.current?.click()} disabled={busy} title="Choose a different PDF" aria-label="Replace PDF"><Replace size={16} /></button>
                  <button type="button" className="cs-icon-btn danger" onClick={clear} disabled={busy} title="Remove PDF" aria-label="Remove PDF"><Trash2 size={16} /></button>
                  <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => pick(event.target.files?.[0])} />
                </div>
              </div>
            )}
          </div>

          <div className="glass cs-card cs-details">
            <div className="cs-field">
              <label htmlFor="cs-note-lesson">Lesson <span aria-hidden="true">*</span></label>
              <Select
                id="cs-note-lesson"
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
              <label htmlFor="cs-note-video">Video <span aria-hidden="true">*</span></label>
              <Select
                id="cs-note-video"
                value={effectiveVideoId}
                onChange={setVideoId}
                disabled={busy || !lessonVideos.length}
                options={[
                  { value: "", label: "Choose the video this PDF belongs to", muted: true },
                  ...lessonVideos.map((video) => ({
                    value: video.id,
                    label: video.title,
                  })),
                ]}
              />
              {!lessonVideos.length && <small>Add a video to this lesson before uploading its PDF.</small>}
            </div>
            <div className="cs-field">
              <label htmlFor="cs-note-title">Title <span aria-hidden="true">*</span></label>
              <input id="cs-note-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="e.g. Limits — lecture notes" disabled={busy} required />
              <small>{title.length}/200</small>
            </div>
            <div className="cs-field">
              <label htmlFor="cs-note-desc">Description</label>
              <textarea id="cs-note-desc" rows={5} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} placeholder="What does this PDF cover?" disabled={busy} />
              <small>{description.length}/2000</small>
            </div>

            {error && <Alert>{error}</Alert>}

            <div className="cs-actions stack">
              <span className="cs-notify"><Bell size={15} /> Notifies {others} member{others === 1 ? "" : "s"}</span>
              <button type="submit" className="cs-publish" disabled={!canPublish}>
                {busy ? <LoaderCircle size={17} className="cs-spin" /> : <CloudUpload size={17} />}
                {phase === "uploading" ? `Uploading ${progress}%` : phase === "publishing" ? "Publishing…" : "Publish PDF"}
              </button>
            </div>
          </div>
        </div>
      </form>

      <AnimatePresence>
        {pageDrag && (
          <motion.div className="cs-page-drop" role="presentation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="cs-page-drop-card" initial={{ scale: 0.82, y: 18 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 10 }}>
              <span className="cs-page-drop-orbit" aria-hidden="true" />
              <motion.span className="cs-page-drop-icon" animate={{ y: [0, -9, 0], rotate: [0, -4, 4, 0] }} transition={{ duration: 1.35, repeat: Infinity }}>
                <CloudUpload size={44} />
              </motion.span>
              <span className="cs-page-drop-spark cs-page-drop-spark-a" aria-hidden="true">✦</span>
              <span className="cs-page-drop-spark cs-page-drop-spark-b" aria-hidden="true">✦</span>
              <b>Drop your PDF anywhere</b>
              <small>Release to add it to this lesson</small>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
