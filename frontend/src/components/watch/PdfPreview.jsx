import { useEffect, useRef } from "react";
import { Download, ExternalLink, X } from "lucide-react";
import { downloadUrl } from "../../utils/media";

// Full-screen PDF viewer in a native <dialog> (Esc closes it).
export default function PdfPreview({ note, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (note && !dialog.open) dialog.showModal();
    if (!note && dialog.open) dialog.close();
  }, [note]);

  return (
    <dialog
      ref={ref}
      className="pdf-dialog"
      aria-label={note ? `Preview of ${note.title}` : "PDF preview"}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {note && (
        <div className="pdf-frame">
          <header>
            <b>{note.title}</b>
            <a href={downloadUrl(note.fileUrl)} className="pdf-act"><Download size={16} /> Download</a>
            <a href={note.fileUrl} target="_blank" rel="noopener noreferrer" className="pdf-act"><ExternalLink size={16} /> Open</a>
            <button type="button" className="pdf-close" onClick={onClose} aria-label="Close preview"><X size={18} /></button>
          </header>
          <iframe title={note.title} src={note.fileUrl} />
        </div>
      )}
    </dialog>
  );
}
