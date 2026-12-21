import { useState } from "react";
import { BookOpen, LoaderCircle, Plus } from "lucide-react";
import { createCommunityLesson } from "../../api/content";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import Alert from "../ui/Alert";

export default function LessonComposer({ community, onPublished }) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const publish = async (event) => {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await createCommunityLesson(community.id, {
        title: title.trim(),
      });
      toast.ok("Lesson created");
      onPublished("lesson");
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="glass cs-card cs-lesson-composer" onSubmit={publish}>
      <div className="cs-compose-head">
        <span className="cs-lesson-icon"><BookOpen size={24} /></span>
        <div className="cs-compose-who">
          <b>Create a new lesson</b>
          <small>Give it a name, then add videos and PDFs in order.</small>
        </div>
      </div>
      <div className="cs-field">
        <label htmlFor="cs-lesson-title">Lesson name <span aria-hidden="true">*</span></label>
        <input id="cs-lesson-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="e.g. Lesson 1 — Introduction to limits" disabled={busy} required />
        <small>{title.length}/200</small>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="cs-actions">
        <span className="cs-notify">The lesson will appear in the Lessons tab.</span>
        <button type="submit" className="cs-publish" disabled={!title.trim() || busy}>
          {busy ? <LoaderCircle size={17} className="cs-spin" /> : <Plus size={17} />}
          {busy ? "Creating…" : "Create lesson"}
        </button>
      </div>
    </form>
  );
}
