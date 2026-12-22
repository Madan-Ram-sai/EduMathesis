import { useState } from "react";
import { Download, ExternalLink, Eye, FileText, NotebookPen } from "lucide-react";
import Avatar from "../ui/Avatar";
import { fmtDate } from "../../utils/validate";
import { downloadUrl } from "../../utils/media";
import PdfPreview from "./PdfPreview";

// PDF notes of the lesson this video belongs to.
export default function NotesPanel({ notes, lessonTitle, loading, hasLesson, isTeacher }) {
  const [open, setOpen] = useState(null);

  if (loading) return <div className="nt-list" aria-busy="true">{[0, 1].map((i) => <div key={i} className="nt-skel" />)}</div>;

  if (!hasLesson || !notes.length) {
    return (
      <div className="cm-empty nt-empty">
        <span><NotebookPen size={30} /></span>
        <h3>{hasLesson ? "No notes for this lesson yet" : "Notes are added to lessons"}</h3>
        <p>
          {isTeacher
            ? "Add a PDF from Create → PDF note and choose this lesson."
            : "Your teacher hasn't uploaded notes here yet. Check back soon."}
        </p>
      </div>
    );
  }

  return (
    <div className="nt">
      <p className="nt-intro">
        <FileText size={16} /> {notes.length} PDF {notes.length === 1 ? "note" : "notes"} for <b>{lessonTitle}</b>
      </p>
      <ul className="nt-list">
        {notes.map((note) => (
          <li key={note.id} className="nt-card">
            <span className="nt-icon" aria-hidden="true"><FileText size={24} /><b>PDF</b></span>
            <div className="nt-copy">
              <h3>{note.title}</h3>
              {note.description && <p>{note.description}</p>}
              <small><Avatar user={note.author} size={18} /> {note.author?.name} · {fmtDate(note.createdAt)}</small>
            </div>
            <div className="nt-actions">
              <button type="button" className="nt-btn primary" onClick={() => setOpen(note)}><Eye size={15} /> Preview</button>
              <a className="nt-btn" href={downloadUrl(note.fileUrl)} aria-label={`Download ${note.title}`}><Download size={15} /> Download</a>
              <a className="nt-btn icon" href={note.fileUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${note.title} in a new tab`}><ExternalLink size={15} /></a>
            </div>
          </li>
        ))}
      </ul>
      <PdfPreview note={open} onClose={() => setOpen(null)} />
    </div>
  );
}
