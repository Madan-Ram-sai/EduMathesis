import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  ClipboardList,
  ExternalLink,
  FileText,
  Link2,
  Paperclip,
  Upload,
  Users,
  X,
} from "lucide-react";
import { getCommunity, listCommunities } from "../api/communities";
import {
  createCommunityAssignment,
  getAssignmentUploadSignature,
  uploadFileToCloudinary,
} from "../api/content";
import { msg } from "../api/http";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Blobs from "../components/ui/Blobs";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import RichEditor from "../components/ui/RichEditor";
import DateTimePicker from "../components/ui/DateTimePicker";

const STARTER = `## Objective
Describe what students should learn or build.

## Instructions
1. First step
2. Second step

## Submission checklist
- [ ] Attach your PDF or solution file before the deadline`;

const MAX_TITLE = 200;
const MAX_DESC = 5000;

const toLocalDateTimeValue = (date) => {
  const copy = new Date(date.getTime());
  copy.setMinutes(copy.getMinutes() - copy.getTimezoneOffset());
  return copy.toISOString().slice(0, 16);
};

const presetDueDate = (daysAhead) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(23, 59, 0, 0);
  return toLocalDateTimeValue(d);
};

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const describeRelativeDue = (value) => {
  if (!value) return "Pick a future due date";
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return "Invalid date";
  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) return "Must be in the future";
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `Due in ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Due in ${hours} hr${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  return `Due in ${days} day${days === 1 ? "" : "s"}`;
};

const normalizeExternalUrl = (raw) => {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.href;
  } catch {
    return "";
  }
};

export default function CreateAssignment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const fileInputRef = useRef(null);

  const [targetCommunityId, setTargetCommunityId] = useState(id || "");
  const [communities, setCommunities] = useState([]);
  const [communityInfo, setCommunityInfo] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(() => presetDueDate(7));
  const [duePreset, setDuePreset] = useState("7");
  const [file, setFile] = useState(null);
  const [links, setLinks] = useState([]);
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkDraft, setLinkDraft] = useState({ label: "", url: "" });
  const [linkError, setLinkError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [pageDrag, setPageDrag] = useState(false);
  const dragDepthRef = useRef(0);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    let active = true;
    listCommunities()
      .then((list) => {
        if (!active) return;
        const available =
          user?.role === "admin" ? list : list.filter((c) => !!c.joinedAt);
        setCommunities(available);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.role]);

  useEffect(() => {
    if (!targetCommunityId) return undefined;
    let active = true;
    getCommunity(targetCommunityId)
      .then((data) => {
        if (!active) return;
        setCommunityInfo(data);
        setLoadError("");
      })
      .catch((e) => {
        if (active) setLoadError(msg(e));
      });
    return () => {
      active = false;
    };
  }, [targetCommunityId]);

  const isDirty = Boolean(
    title.trim() || description.trim() || file || links.length > 0,
  );

  const composedDescription = useMemo(() => {
    const base = description.trim();
    if (!links.length) return base;
    const linksBlock =
      "## Reference links\n" +
      links.map((item) => `- [${(item.label || item.url).replace(/[[\]]/g, "")}](${item.url})`).join("\n");
    return base ? `${base}\n\n${linksBlock}` : linksBlock;
  }, [description, links]);

  const returnPath = `/communities/${id || targetCommunityId}?tab=assignments`;

  const handleCloseAttempt = () => {
    if (submitting) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    navigate(returnPath);
  };

  const handlePickFile = useCallback((picked) => {
    if (!picked) return;
    setFile(picked);
    setSubmitError("");
  }, []);

  useEffect(() => {
    const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes("Files");
    const reset = () => {
      dragDepthRef.current = 0;
      setPageDrag(false);
    };
    const enter = (event) => {
      if (submitting || !hasFiles(event)) return;
      event.preventDefault();
      dragDepthRef.current += 1;
      setPageDrag(true);
    };
    const over = (event) => {
      if (submitting || !hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const leave = () => {
      if (submitting) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setPageDrag(false);
    };
    const drop = (event) => {
      if (submitting || !hasFiles(event)) return;
      event.preventDefault();
      reset();
      handlePickFile(event.dataTransfer.files?.[0]);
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
  }, [handlePickFile, submitting]);

  const handleAddLink = () => {
    const cleanUrl = normalizeExternalUrl(linkDraft.url);
    if (!cleanUrl) {
      setLinkError("Enter a valid URL (e.g. https://example.com/resource).");
      return;
    }
    setLinks((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        label: linkDraft.label.trim(),
        url: cleanUrl,
      },
    ]);
    setLinkDraft({ label: "", url: "" });
    setLinkError("");
    setShowLinkBox(false);
  };

  const dueValid = (() => {
    if (!dueDate) return false;
    const d = new Date(dueDate);
    return !Number.isNaN(d.getTime()) && d > new Date();
  })();

  const canAssign =
    !submitting &&
    Boolean(targetCommunityId) &&
    title.trim().length >= 2 &&
    dueValid &&
    composedDescription.length <= MAX_DESC;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (title.trim().length < 2) {
      setSubmitError("Title must be at least 2 characters.");
      return;
    }
    const due = new Date(dueDate);
    if (Number.isNaN(due.getTime()) || due <= new Date()) {
      setSubmitError("Due date must be in the future.");
      return;
    }
    if (composedDescription.length > MAX_DESC) {
      setSubmitError(`Instructions and links cannot exceed ${MAX_DESC} characters.`);
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    setSubmitError("");
    try {
      let fileUrl = "";
      if (file) {
        const signature = await getAssignmentUploadSignature(targetCommunityId);
        const uploaded = await uploadFileToCloudinary(
          file,
          signature,
          setUploadProgress,
        );
        fileUrl = uploaded.secure_url;
      }

      await createCommunityAssignment(targetCommunityId, {
        title: title.trim(),
        description: composedDescription,
        dueDate: due.toISOString(),
        ...(fileUrl ? { fileUrl } : {}),
      });

      toast.ok("Assignment published");
      navigate(`/communities/${targetCommunityId}?tab=assignments`, { replace: true });
    } catch (e) {
      setSubmitError(msg(e));
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const activeCommunityName =
    communityInfo?.name ||
    communities.find((c) => c.id === targetCommunityId)?.name ||
    "Community";

  return (
    <div className="page assign-studio-page" data-page="community">
      <Blobs />

      <header className="assign-studio-bar glass">
        <div className="assign-studio-bar-left">
          <button
            type="button"
            className="assign-close-btn"
            onClick={handleCloseAttempt}
            disabled={submitting}
            aria-label="Close assignment editor"
            title="Back to assignments"
          >
            <X size={20} />
          </button>
          <span className="assign-badge-icon" aria-hidden="true">
            <ClipboardList size={19} />
          </span>
          <div className="assign-studio-title">
            <h1>Assignment</h1>
            <small>{activeCommunityName}</small>
          </div>
        </div>

        <div className="assign-studio-bar-right">
          <span className="assign-bar-status">
            {submitting
              ? file
                ? `Uploading file ${uploadProgress}%`
                : "Publishing assignment…"
              : canAssign
                ? "Ready to assign"
                : "Enter title & future due date"}
          </span>
          <Button
            type="submit"
            form="assignment-studio-form"
            className="assign-submit-btn"
            loading={submitting}
            disabled={!canAssign}
          >
            Assign
          </Button>
        </div>
      </header>

      <main className="assign-studio-main-wrap">
        {(loadError || submitError) && (
          <div className="assign-studio-alert">
            <Alert>{loadError || submitError}</Alert>
          </div>
        )}

        <form
          id="assignment-studio-form"
          className="assign-studio-grid"
          onSubmit={handleSubmit}
        >
          {/* Left main column */}
          <div className="assign-studio-main">
            <section className="glass assign-card assign-editor-card">
              <div className="assign-title-box">
                <label htmlFor="assign-title-input">
                  Title <span aria-hidden="true">*</span>
                </label>
                <input
                  id="assign-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  minLength={2}
                  maxLength={MAX_TITLE}
                  placeholder="Untitled Assignment"
                  autoFocus
                  required
                />
                <span className="assign-char-count">
                  {title.length}/{MAX_TITLE}
                </span>
              </div>

              <div className="assign-desc-box">
                <span className="assign-desc-label">Instructions (optional)</span>
                <RichEditor
                  value={description}
                  onChange={setDescription}
                  maxLength={MAX_DESC}
                  disabled={submitting}
                  starter={STARTER}
                />
              </div>
            </section>

            <section
              className={`glass assign-card assign-attach-card ${dragActive ? "dragging" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handlePickFile(dropped);
              }}
            >
              <div className="assign-attach-head">
                <div>
                  <h2>Attach</h2>
                  <p>Upload a worksheet/file or include helpful reference links.</p>
                </div>
                {dragActive && <span className="assign-drop-pill">Drop file to attach</span>}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                className="assign-hidden-input"
                onChange={(e) => handlePickFile(e.target.files?.[0] || null)}
                disabled={submitting}
              />

              <div className="assign-attach-actions">
                <button
                  type="button"
                  className="assign-circle-action"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={submitting}
                >
                  <span className="assign-circle-icon upload">
                    <Upload size={20} />
                  </span>
                  <span>{file ? "Replace file" : "Upload"}</span>
                </button>

                <button
                  type="button"
                  className="assign-circle-action"
                  onClick={() => {
                    setShowLinkBox((open) => !open);
                    setLinkError("");
                  }}
                  disabled={submitting}
                >
                  <span className="assign-circle-icon link">
                    <Link2 size={20} />
                  </span>
                  <span>Link</span>
                </button>

              </div>

              {showLinkBox && (
                <div className="assign-link-drawer">
                  <div className="assign-link-fields">
                    <input
                      type="text"
                      value={linkDraft.label}
                      onChange={(e) =>
                        setLinkDraft((prev) => ({ ...prev, label: e.target.value }))
                      }
                      placeholder="Label (optional, e.g. Lecture Slides)"
                      maxLength={80}
                    />
                    <input
                      type="url"
                      value={linkDraft.url}
                      onChange={(e) => {
                        setLinkDraft((prev) => ({ ...prev, url: e.target.value }));
                        setLinkError("");
                      }}
                      placeholder="https://…"
                    />
                  </div>
                  {linkError && <p className="assign-inline-err">{linkError}</p>}
                  <div className="assign-link-btns">
                    <Button
                      type="button"
                      className="sm"
                      variant="ghost"
                      onClick={() => {
                        setShowLinkBox(false);
                        setLinkError("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="button" className="sm" onClick={handleAddLink}>
                      Add link
                    </Button>
                  </div>
                </div>
              )}

              {(file || links.length > 0) && (
                <div className="assign-attached-list">
                  {file && (
                    <div className="assign-attached-chip">
                      <span className="assign-attached-icon">
                        <FileText size={17} />
                      </span>
                      <div className="assign-attached-meta">
                        <b>{file.name}</b>
                        <small>
                          {formatFileSize(file.size)} · Uploads securely to Cloudinary
                        </small>
                      </div>
                      <button
                        type="button"
                        className="assign-remove-chip"
                        onClick={() => {
                          setFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        disabled={submitting}
                        aria-label="Remove attached file"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  )}

                  {links.map((item) => (
                    <div className="assign-attached-chip" key={item.id}>
                      <span className="assign-attached-icon link">
                        <ExternalLink size={16} />
                      </span>
                      <div className="assign-attached-meta">
                        <b>{item.label || item.url}</b>
                        <small>{item.url}</small>
                      </div>
                      <button
                        type="button"
                        className="assign-remove-chip"
                        onClick={() =>
                          setLinks((prev) => prev.filter((row) => row.id !== item.id))
                        }
                        disabled={submitting}
                        aria-label="Remove reference link"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right sidebar */}
          <aside className="assign-studio-side">
            <section className="glass assign-card assign-settings-card">
              <div className="assign-setting-group">
                <label htmlFor="assign-community-select">For</label>
                {communities.length > 1 ? (
                  <select
                    id="assign-community-select"
                    className="community-select assign-side-select"
                    value={targetCommunityId}
                    onChange={(e) => setTargetCommunityId(e.target.value)}
                    disabled={submitting}
                  >
                    {communities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="assign-static-pill">{activeCommunityName}</div>
                )}
              </div>

              <div className="assign-setting-group">
                <span className="assign-setting-label">Assign to</span>
                <div className="assign-audience-pill">
                  <Users size={16} aria-hidden="true" />
                  <span>
                    All students
                    {communityInfo?.memberCount != null
                      ? ` · ${communityInfo.memberCount} members`
                      : ""}
                  </span>
                </div>
              </div>

              <div className="assign-setting-group">
                <label htmlFor="assign-due-input">Due</label>
                <div className="assign-due-presets" role="group" aria-label="Due date presets">
                  {[
                    { key: "1", label: "Tomorrow" },
                    { key: "3", label: "3 days" },
                    { key: "7", label: "1 week" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={duePreset === opt.key ? "on" : ""}
                      onClick={() => {
                        setDuePreset(opt.key);
                        setDueDate(presetDueDate(Number(opt.key)));
                      }}
                      disabled={submitting}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <DateTimePicker
                  id="assign-due-input"
                  value={dueDate}
                  min={new Date()}
                  disabled={submitting}
                  onChange={(v) => {
                    setDuePreset("custom");
                    setDueDate(v);
                  }}
                />
                <small className={`assign-due-hint ${dueValid ? "ok" : "warn"}`}>
                  <CalendarClock size={14} aria-hidden="true" />
                  {describeRelativeDue(dueDate)}
                </small>
              </div>

              <div className="assign-summary-box">
                <h3>Publishing summary</h3>
                <ul>
                  <li>
                    <Bell size={14} aria-hidden="true" />
                    <span>Notifies members of {activeCommunityName}</span>
                  </li>
                  <li>
                    <Paperclip size={14} aria-hidden="true" />
                    <span>
                      {file
                        ? `1 file (${file.name})`
                        : links.length
                          ? `${links.length} reference link${links.length > 1 ? "s" : ""}`
                          : "No file attached yet"}
                    </span>
                  </li>
                </ul>
              </div>
            </section>
          </aside>
        </form>
      </main>

      {pageDrag && (
        <div className="assign-page-drop" role="presentation">
          <div className="assign-page-drop-card">
            <span className="assign-page-drop-orbit" aria-hidden="true" />
            <span className="assign-page-drop-icon" aria-hidden="true">
              <Upload size={42} />
            </span>
            <span className="assign-page-drop-spark assign-page-drop-spark-a" aria-hidden="true">✦</span>
            <span className="assign-page-drop-spark assign-page-drop-spark-b" aria-hidden="true">✦</span>
            <b>Drop your file anywhere</b>
            <small>Release to attach it to this assignment</small>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDiscard}
        title="Discard this assignment?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          navigate(returnPath);
        }}
      >
        <p>You have unsaved changes. Leaving now will discard your draft assignment.</p>
      </ConfirmDialog>
    </div>
  );
}
