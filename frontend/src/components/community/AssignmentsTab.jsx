import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  BellOff,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  getSubmissionUploadSignature,
  gradeAssignmentSubmission,
  listAssignmentSubmissions,
  listCommunityAssignments,
  submitAssignment,
  uploadFileToCloudinary,
} from "../../api/content";
import { msg } from "../../api/http";
import { useToast } from "../../context/ToastContext";
import { fmtDate } from "../../utils/validate";
import Avatar from "../ui/Avatar";
import GlassCard from "../ui/GlassCard";
import { Field } from "../ui/Field";
import Button from "../ui/Button";
import Alert from "../ui/Alert";
import RichText from "../ui/RichText";

const PAGE_SIZE = 20;
const SUBMISSION_PAGE_SIZE = 10;

const fmtDue = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export function AssignmentCard({
  item,
  currentUser,
  isTeacher,
  communityId,
  isMuted = false,
  busyMute = false,
  onToggleMute,
  onDelete,
  onUpdated,
  showDetailsLink = true,
  highlighted = false,
}) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [submitError, setSubmitError] = useState("");
  const [showSubmissions, setShowSubmissions] = useState(false);
  const [subsPage, setSubsPage] = useState(1);
  const [subsState, setSubsState] = useState({ page: 0, data: null, error: "" });
  const [showAll, setShowAll] = useState(false);
  const [gradingId, setGradingId] = useState("");
  const [gradeInputs, setGradeInputs] = useState({});
  const [savingGrade, setSavingGrade] = useState(false);
  const cardRef = useRef(null);

  const canDelete =
    currentUser && (currentUser.role === "admin" || currentUser.id === item.author?.id);
  const isPastDue = item.dueDate ? new Date() > new Date(item.dueDate) : false;
  const isStudent = currentUser?.role === "student";
  const mySubmission = item.mySubmission ?? null;
  // long instructions are collapsed in lists; the detail page shows everything
  const isLong = showDetailsLink && (item.description?.length ?? 0) > 360;

  useEffect(() => {
    if (!showSubmissions || !isTeacher) return undefined;
    let active = true;
    listAssignmentSubmissions(item.id, { page: subsPage, limit: SUBMISSION_PAGE_SIZE })
      .then((data) => active && setSubsState({ page: subsPage, data, error: "" }))
      .catch((e) => active && setSubsState({ page: subsPage, data: null, error: msg(e) }));
    return () => {
      active = false;
    };
  }, [item.id, isTeacher, showSubmissions, subsPage]);

  useEffect(() => {
    if (!highlighted || !cardRef.current) return undefined;
    const frame = requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      cardRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [highlighted]);

  const draggingFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

  const handleDragEnter = (event) => {
    if (submitting || !draggingFiles(event)) return;
    event.preventDefault();
    setDragActive(true);
  };

  const handleDragOver = (event) => {
    if (submitting || !draggingFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setDragActive(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    if (submitting) return;
    const dropped = event.dataTransfer?.files?.[0];
    if (!dropped) return;
    setFile(dropped);
    setSubmitError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!file || submitting) return;
    setSubmitting(true);
    setProgress(0);
    setSubmitError("");
    try {
      const signature = await getSubmissionUploadSignature(communityId || item.communityId);
      const uploaded = await uploadFileToCloudinary(file, signature, setProgress);
      const created = await submitAssignment(item.id, { fileUrl: uploaded.secure_url });
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      toast.ok("Assignment submitted");
      onUpdated?.({
        ...item,
        mySubmission: created,
        submissionCount: (item.submissionCount ?? 0) + 1,
      });
    } catch (e) {
      setSubmitError(msg(e));
    } finally {
      setSubmitting(false);
      setProgress(0);
    }
  };

  const openGradeForm = (submission) => {
    setGradingId((current) => (current === submission.id ? "" : submission.id));
    setGradeInputs((prev) => ({
      ...prev,
      [submission.id]: prev[submission.id] ?? {
        grade: submission.grade || "",
        feedback: submission.feedback || "",
      },
    }));
  };

  const handleGradeSubmit = async (event, submission) => {
    event.preventDefault();
    const entry = gradeInputs[submission.id] ?? { grade: "", feedback: "" };
    if (!entry.grade.trim() || savingGrade) return;
    setSavingGrade(true);
    try {
      const updated = await gradeAssignmentSubmission(submission.id, {
        grade: entry.grade.trim(),
        feedback: entry.feedback.trim(),
      });
      setSubsState((prev) =>
        prev.data
          ? {
              ...prev,
              data: {
                ...prev.data,
                items: prev.data.items.map((row) =>
                  row.id === submission.id ? { ...row, ...updated } : row,
                ),
              },
            }
          : prev,
      );
      setGradingId("");
      toast.ok(`Graded ${submission.student?.name || "submission"}`);
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setSavingGrade(false);
    }
  };

  const subsLoading = showSubmissions && subsState.page !== subsPage;
  const subsData = subsState.page === subsPage ? subsState.data : null;

  return (
    <GlassCard
      as="article"
      ref={cardRef}
      id={`assignment-${item.id}`}
      tabIndex={highlighted ? -1 : undefined}
      className={`content-card content-assignment ${highlighted ? "content-highlighted" : ""}`}
    >
      <div className="content-card-header">
        <Avatar user={item.author} size={42} />
        <div className="content-author">
          <b>{item.author?.name || "Teacher"}</b>
          <small>
            <CalendarDays size={13} /> {fmtDate(item.createdAt)} · {item.author?.role || "teacher"}
          </small>
        </div>
        <span className="content-label assignment">Assignment</span>
      </div>

      <div className="content-body">
        <div className="assignment-head-row">
          <h3>{item.title}</h3>
          <span className={`assignment-due ${isPastDue ? "past" : ""}`}>
            <Clock size={13} aria-hidden="true" />
            {isPastDue ? "Closed " : "Due "}
            {fmtDue(item.dueDate)}
          </span>
        </div>

        {item.description && (
          <>
            <RichText className={isLong && !showAll ? "rich-clamp" : ""}>{item.description}</RichText>
            {isLong && (
              <button type="button" className="rich-more" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show less" : "Show more"}
              </button>
            )}
          </>
        )}

        {item.fileUrl && (
          <a
            href={item.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="assignment-attachment"
          >
            <FileText size={15} aria-hidden="true" /> View assignment attachment
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
      </div>

      {isStudent && (
        <div className="assignment-student-box">
          {mySubmission ? (
            <div className="assignment-submitted-box">
              <div className="assignment-submitted-top">
                <span className={`status ${mySubmission.status}`}>
                  <CheckCircle2 size={13} aria-hidden="true" /> {mySubmission.status}
                </span>
                <small>Submitted {fmtDue(mySubmission.submittedAt)}</small>
                <a
                  href={mySubmission.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="assignment-file-link"
                >
                  View my file <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>
              {mySubmission.status === "graded" && (
                <div className="assignment-grade-result">
                  <div>
                    <strong>Grade:</strong> {mySubmission.grade}
                  </div>
                  {mySubmission.feedback && <p>{mySubmission.feedback}</p>}
                </div>
              )}
            </div>
          ) : (
            <form className="assignment-submit-form" onSubmit={handleSubmit}>
              {submitError && <Alert>{submitError}</Alert>}
              <div
                className="assignment-submit-row"
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <label
                  className={`community-file assignment-file-input ${dragActive ? "drag-over" : ""} ${file ? "has-file" : ""}`.trim()}
                >
                  <Upload size={17} aria-hidden="true" className="assignment-drop-icon" />
                  <span className="assignment-drop-copy">
                    <b>
                      {file?.name || (dragActive ? "Drop your file to attach" : "Upload your work")}
                    </b>
                    <small>
                      {file
                        ? "Click or drop another file to replace it"
                        : "Drag & drop here, or click to browse (PDF, image, doc…)"}
                    </small>
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    onChange={(e) => {
                      setFile(e.target.files?.[0] || null);
                      setSubmitError("");
                    }}
                    disabled={submitting}
                  />
                </label>
                <Button
                  type="submit"
                  className="sm"
                  loading={submitting}
                  disabled={!file || submitting}
                  icon={<Upload size={15} />}
                >
                  {submitting ? `Uploading ${progress}%` : isPastDue ? "Submit late" : "Submit"}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {isTeacher && showSubmissions && (
        <div className="assignment-submissions-panel">
          <div className="assignment-submissions-head">
            <h4>
              <GraduationCap size={16} aria-hidden="true" /> Submissions ({subsData?.total ?? item.submissionCount ?? 0})
            </h4>
          </div>
          {subsState.error && <Alert>{subsState.error}</Alert>}
          {subsLoading ? (
            <div className="skel" style={{ height: 78 }} />
          ) : subsData?.items.length ? (
            <>
              <div className="assignment-submission-list">
                {subsData.items.map((sub) => {
                  const isEditing = gradingId === sub.id;
                  const draft = gradeInputs[sub.id] ?? {
                    grade: sub.grade || "",
                    feedback: sub.feedback || "",
                  };
                  return (
                    <div className="assignment-submission-row" key={sub.id}>
                      <div className="assignment-submission-main">
                        <Avatar user={sub.student} size={36} />
                        <div className="assignment-submission-meta">
                          <b>
                            {sub.student?.name || "Student"}{" "}
                            <span className={`status ${sub.status}`}>{sub.status}</span>
                          </b>
                          <small>
                            @{sub.student?.username} · {fmtDue(sub.submittedAt)}
                          </small>
                          {sub.status === "graded" && (
                            <p className="assignment-grade-note">
                              <strong>Grade: {sub.grade}</strong>
                              {sub.feedback ? ` — ${sub.feedback}` : ""}
                            </p>
                          )}
                        </div>
                        <div className="assignment-submission-btns">
                          <a
                            href={sub.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn sm ghost"
                          >
                            View file <ExternalLink size={13} />
                          </a>
                          <Button
                            type="button"
                            className="sm"
                            variant={sub.status === "graded" ? "ghost" : "primary"}
                            onClick={() => openGradeForm(sub)}
                          >
                            {isEditing ? "Cancel" : sub.status === "graded" ? "Edit grade" : "Grade"}
                          </Button>
                        </div>
                      </div>
                      {isEditing && (
                        <form
                          className="assignment-grade-form"
                          onSubmit={(e) => handleGradeSubmit(e, sub)}
                        >
                          <Field
                            label="Grade"
                            value={draft.grade}
                            maxLength={50}
                            placeholder="e.g. A+, 95/100"
                            onChange={(e) =>
                              setGradeInputs((prev) => ({
                                ...prev,
                                [sub.id]: { ...draft, grade: e.target.value },
                              }))
                            }
                            required
                          />
                          <Field
                            label="Feedback (optional)"
                            value={draft.feedback}
                            maxLength={2000}
                            placeholder="Helpful remarks for the student"
                            onChange={(e) =>
                              setGradeInputs((prev) => ({
                                ...prev,
                                [sub.id]: { ...draft, feedback: e.target.value },
                              }))
                            }
                          />
                          <Button
                            type="submit"
                            className="sm"
                            loading={savingGrade}
                            disabled={savingGrade || !draft.grade.trim()}
                          >
                            Save grade
                          </Button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
              {subsData.total > SUBMISSION_PAGE_SIZE && (
                <div className="community-pagination">
                  <Button
                    className="sm"
                    variant="ghost"
                    disabled={subsPage <= 1}
                    onClick={() => setSubsPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span>
                    Page {subsPage} of {Math.ceil(subsData.total / subsData.limit)}
                  </span>
                  <Button
                    className="sm"
                    variant="ghost"
                    disabled={subsPage * subsData.limit >= subsData.total}
                    onClick={() => setSubsPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="assignment-submissions-empty">No submissions yet.</p>
          )}
        </div>
      )}

      <div className="content-card-actions">
        <div className="assignment-action-left">
          {showDetailsLink && (
            <Link className="soft" to={`/content/${item.id}`}>
              Open details
            </Link>
          )}
          {isTeacher && (
            <button
              type="button"
              className="assignment-subs-toggle"
              onClick={() => setShowSubmissions((open) => !open)}
            >
              <GraduationCap size={15} aria-hidden="true" />
              {showSubmissions
                ? "Hide submissions"
                : `Submissions (${item.submissionCount ?? 0})`}
            </button>
          )}
        </div>

        <div className="content-card-buttons">
          {onToggleMute && (
            <button
              type="button"
              className={`mute-btn ${isMuted ? "muted" : ""}`}
              onClick={() => onToggleMute(item)}
              disabled={busyMute}
              aria-pressed={isMuted}
              aria-label={
                isMuted
                  ? "Unmute notifications for this assignment"
                  : "Mute notifications for this assignment"
              }
              title={isMuted ? "Unmute notifications" : "Mute notifications"}
            >
              {isMuted ? <BellOff size={15} aria-hidden="true" /> : <Bell size={15} aria-hidden="true" />}
              {busyMute ? "Saving…" : isMuted ? "Muted" : "Mute"}
            </button>
          )}
          {canDelete && onDelete && (
            <button
              type="button"
              className="content-delete"
              onClick={() => onDelete(item)}
              aria-label="Delete assignment"
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
        </div>
      </div>
    </GlassCard>
  );
}

export default function AssignmentsTab({
  communityId,
  currentUser,
  isTeacher,
  mutedContentIds,
  mutingContentId,
  onToggleMute,
  onDeleteAssignment,
  deletedContentId,
  highlightId,
}) {
  const navigate = useNavigate();
  const [loadingMoreKey, setLoadingMoreKey] = useState(null);
  const [listState, setListState] = useState({
    key: "",
    items: null,
    nextCursor: null,
    error: "",
  });
  const highlightLoadingRef = useRef(false);

  const requestKey = communityId;

  useEffect(() => {
    let active = true;
    listCommunityAssignments(communityId, { limit: PAGE_SIZE })
      .then((res) => {
        if (active) {
          setListState({
            key: requestKey,
            items: res.items,
            nextCursor: res.nextCursor,
            error: "",
          });
        }
      })
      .catch((e) => {
        if (active) {
          setListState({ key: requestKey, items: null, nextCursor: null, error: msg(e) });
        }
      });
    return () => {
      active = false;
    };
  }, [communityId, requestKey]);

  const currentState = listState.key === requestKey ? listState : null;
  const items = (currentState?.items ?? null)?.filter((it) => it.id !== deletedContentId) ?? null;
  const nextCursor = currentState?.nextCursor ?? null;
  const error = currentState?.error || "";
  const loading = !currentState || loadingMoreKey === requestKey;

  const loadMore = async () => {
    if (!nextCursor || loading) return;
    setLoadingMoreKey(requestKey);
    try {
      const res = await listCommunityAssignments(communityId, {
        cursor: nextCursor,
        limit: PAGE_SIZE,
      });
      setListState((cur) =>
        cur.key === requestKey
          ? {
              ...cur,
              items: [...(cur.items || []), ...res.items],
              nextCursor: res.nextCursor,
              error: "",
            }
          : cur,
      );
    } catch (e) {
      setListState((cur) => (cur.key === requestKey ? { ...cur, error: msg(e) } : cur));
    } finally {
      setLoadingMoreKey((cur) => (cur === requestKey ? null : cur));
    }
  };

  useEffect(() => {
    if (
      !highlightId ||
      !items ||
      items.some((item) => item.id === highlightId) ||
      !nextCursor ||
      loading ||
      highlightLoadingRef.current
    ) {
      return;
    }
    highlightLoadingRef.current = true;
    setLoadingMoreKey(requestKey);
    listCommunityAssignments(communityId, { cursor: nextCursor, limit: PAGE_SIZE })
      .then((res) => {
        setListState((cur) =>
          cur.key === requestKey
            ? {
                ...cur,
                items: [...(cur.items || []), ...res.items],
                nextCursor: res.nextCursor,
                error: "",
              }
            : cur,
        );
      })
      .catch((e) => {
        setListState((cur) => (cur.key === requestKey ? { ...cur, error: msg(e) } : cur));
      })
      .finally(() => {
        highlightLoadingRef.current = false;
        setLoadingMoreKey((cur) => (cur === requestKey ? null : cur));
      });
  }, [highlightId, items, nextCursor, loading, communityId, requestKey]);

  const updateItem = (updated) => {
    setListState((cur) =>
      cur.key === requestKey && cur.items
        ? {
            ...cur,
            items: cur.items.map((entry) => (entry.id === updated.id ? updated : entry)),
          }
        : cur,
    );
  };

  return (
    <section className="community-assignments">
      <div className="community-feed-heading">
        <div>
          <h2>Assignments</h2>
          <p className="assignments-sub">
            {isTeacher
              ? "Create assignments, review submissions, and grade student work."
              : "View assignments, upload submissions, and check your grades."}
          </p>
        </div>
        {isTeacher && (
          <Button
            type="button"
            className="sm"
            variant="primary"
            onClick={() => navigate(`/communities/${communityId}/assignments/new`)}
            icon={<Plus size={16} />}
          >
            New assignment
          </Button>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      {items === null && loading ? (
        <div className="grid">
          <div className="skel" />
          <div className="skel" />
        </div>
      ) : items?.length ? (
        <>
          <div className="content-list">
            {items.map((item) => (
              <AssignmentCard
                key={item.id}
                item={item}
                currentUser={currentUser}
                isTeacher={isTeacher}
                communityId={communityId}
                isMuted={mutedContentIds.has(item.id)}
                busyMute={mutingContentId === item.id}
                onToggleMute={onToggleMute}
                onDelete={onDeleteAssignment}
                onUpdated={updateItem}
                highlighted={highlightId === item.id}
              />
            ))}
          </div>
          {nextCursor && (
            <Button className="sm" variant="ghost" loading={loading} onClick={loadMore}>
              Load more
            </Button>
          )}
        </>
      ) : items === null ? null : (
        <GlassCard className="empty">
          <ClipboardList size={34} />
          <h3>No assignments yet</h3>
          <p>
            {isTeacher
              ? "Click “New assignment” to share your first task with this community."
              : "When your teacher posts an assignment, it will show up here."}
          </p>
        </GlassCard>
      )}
    </section>
  );
}
