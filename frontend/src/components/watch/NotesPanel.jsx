import { useState } from "react";
import { Download, ExternalLink, Eye, FileText, Link2, NotebookPen } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { useContextMenu } from "../../hooks/useContextMenu";
import { copyToClipboard } from "../../utils/clipboard";
import { downloadUrl, triggerDownload } from "../../utils/media";
import Avatar from "../ui/Avatar";
import ContextMenu from "../ui/ContextMenu";
import { fmtDate } from "../../utils/validate";
import PdfPreview from "./PdfPreview";

// PDF notes of the lesson this video belongs to.
export default function NotesPanel({ notes, lessonTitle, loading, hasLesson, isTeacher }) {
  const toast = useToast();
  const [open, setOpen] = useState(null);
  const { menu, openMenu, closeMenu } = useContextMenu();

  const copyNoteLink = async (note) => {
    try {
      await copyToClipboard(note.fileUrl);
      toast.ok("PDF link copied");
    } catch {
      toast.err("Couldn't copy the link");
    }
  };

  const openNoteMenu = (event, note) => {
    openMenu(event, {
      title: note.title,
      actions: [
        { label: "Preview note", icon: Eye, onSelect: () => setOpen(note) },
        { label: "Download PDF", icon: Download, onSelect: () => triggerDownload(note.fileUrl) },
        {
          label: "Open in new tab",
          icon: ExternalLink,
          onSelect: () => window.open(note.fileUrl, "_blank", "noopener,noreferrer"),
        },
        { divider: true },
        { label: "Copy PDF link", icon: Link2, onSelect: () => copyNoteLink(note) },
      ],
    });
  };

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
          <li key={note.id} className="nt-card" onContextMenu={(event) => openNoteMenu(event, note)}>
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
      <ContextMenu menu={menu} onClose={closeMenu} />
    </div>
  );
}
